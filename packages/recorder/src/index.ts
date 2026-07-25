import { AsyncLocalStorage } from "node:async_hooks";
import { randomBytes, randomUUID } from "node:crypto";
import type {
  AgentEvent,
  EventPayload,
  EventType,
} from "@agentifai-oss/domain";

export type RecorderOptions = {
  endpoint?: string;
  serviceName: string;
  producerId?: string;
  producerVersion?: string;
  flushIntervalMs?: number;
  maxBatchSize?: number;
  maxQueueSize?: number;
  headers?: Record<string, string>;
  transport?: Transport;
  onDiagnostic?: (diagnostic: RecorderDiagnostic) => void;
};

export type RecorderDiagnostic = {
  level: "debug" | "warn" | "error";
  code: string;
  message: string;
};

export interface Transport {
  send(events: AgentEvent[]): Promise<void>;
}

type Context = { sessionId: string; traceId: string; spanId?: string };

const contextStorage = new AsyncLocalStorage<Context>();

export class Redactor {
  private readonly sensitiveKey =
    /authorization|cookie|api[-_]?key|secret|password|token/i;
  private readonly credential =
    /\b(?:sk-[A-Za-z0-9_-]{16,}|Bearer\s+[A-Za-z0-9._-]{12,}|AIza[A-Za-z0-9_-]{20,})\b/g;

  public redact<T>(input: T): { value: T; paths: string[] } {
    const paths: string[] = [];
    const visit = (value: unknown, path: string, depth: number): unknown => {
      if (depth > 12) {
        paths.push(path);
        return "[TRUNCATED:MAX_DEPTH]";
      }
      if (typeof value === "string") {
        const masked = value.replace(this.credential, "[REDACTED:CREDENTIAL]");
        if (masked !== value) paths.push(path);
        return masked.length > 64_000
          ? `${masked.slice(0, 64_000)}[TRUNCATED]`
          : masked;
      }
      if (Array.isArray(value))
        return value
          .slice(0, 1_000)
          .map((item, index) => visit(item, `${path}[${index}]`, depth + 1));
      if (typeof value === "object" && value !== null) {
        return Object.fromEntries(
          Object.entries(value).map(([key, item]) => {
            const childPath = path ? `${path}.${key}` : key;
            if (this.sensitiveKey.test(key)) {
              paths.push(childPath);
              return [key, "[REDACTED:SENSITIVE_KEY]"];
            }
            return [key, visit(item, childPath, depth + 1)];
          }),
        );
      }
      return value;
    };
    return { value: visit(input, "", 0) as T, paths };
  }
}

export class HttpTransport implements Transport {
  public constructor(
    private readonly endpoint: string,
    private readonly headers: Record<string, string> = {},
  ) {}

  public async send(events: AgentEvent[]): Promise<void> {
    const response = await fetch(
      `${this.endpoint.replace(/\/$/, "")}/api/v1/events:batch`,
      {
        method: "POST",
        headers: { "content-type": "application/json", ...this.headers },
        body: JSON.stringify({
          batchId: randomUUID(),
          sentAt: new Date().toISOString(),
          events,
        }),
      },
    );
    if (!response.ok)
      throw new Error(`AgentifAI ingest failed with HTTP ${response.status}`);
  }
}

export class Recorder {
  private readonly queue: AgentEvent[] = [];
  private readonly instanceId = randomUUID();
  private readonly redactor = new Redactor();
  private readonly transport: Transport;
  private sequence = 0;
  private timer: NodeJS.Timeout | undefined;
  private flushing = false;

  public constructor(private readonly options: RecorderOptions) {
    this.transport =
      options.transport ??
      new HttpTransport(
        options.endpoint ?? "http://127.0.0.1:4319",
        options.headers,
      );
  }

  public async session<T>(
    metadata: {
      name: string;
      attributes?: Record<string, string | number | boolean | null | string[]>;
    },
    operation: (session: Recorder) => Promise<T>,
  ): Promise<T> {
    const context = {
      sessionId: randomUUID(),
      traceId: randomBytes(16).toString("hex"),
    };
    return contextStorage.run(context, async () => {
      this.record(
        "session.started",
        { name: metadata.name, kind: "agent" },
        metadata.attributes,
      );
      try {
        const result = await operation(this);
        this.record("session.ended", {
          name: metadata.name,
          kind: "agent",
          status: "ok",
        });
        await this.flush();
        return result;
      } catch (error) {
        this.record("error.recorded", {
          error: {
            message: error instanceof Error ? error.message : String(error),
          },
        });
        this.record("session.ended", {
          name: metadata.name,
          kind: "agent",
          status: "error",
        });
        await this.flush();
        throw error;
      }
    });
  }

  public async span<T>(
    descriptor: { name: string; kind: NonNullable<EventPayload["kind"]> },
    operation: (span: Recorder) => Promise<T>,
  ): Promise<T> {
    const parent = this.requireContext();
    const spanId = randomBytes(8).toString("hex");
    const next = { ...parent, spanId };
    return contextStorage.run(next, async () => {
      this.record(kindType(descriptor.kind, "started"), descriptor);
      try {
        const result = await operation(this);
        this.record(kindType(descriptor.kind, "ended"), {
          ...descriptor,
          status: "ok",
        });
        return result;
      } catch (error) {
        this.record("error.recorded", {
          error: {
            message: error instanceof Error ? error.message : String(error),
          },
        });
        this.record(kindType(descriptor.kind, "ended"), {
          ...descriptor,
          status: "error",
        });
        throw error;
      }
    });
  }

  public record(
    type: EventType,
    payload: EventPayload,
    attributes: Record<
      string,
      string | number | boolean | null | string[]
    > = {},
  ): string {
    const context = this.requireContext();
    const sanitized = this.redactor.redact({ payload, attributes });
    const event: AgentEvent = {
      schemaVersion: "1.0",
      eventId: randomUUID(),
      sessionId: context.sessionId,
      traceId: context.traceId,
      ...(context.spanId ? { spanId: context.spanId } : {}),
      producer: {
        id: this.options.producerId ?? "@agentifai-oss/recorder",
        version: this.options.producerVersion ?? "0.1.0",
        instanceId: this.instanceId,
        sequence: this.sequence++,
      },
      type,
      occurredAt: new Date().toISOString(),
      observedAt: new Date().toISOString(),
      attributes: {
        "agent.name": this.options.serviceName,
        ...sanitized.value.attributes,
        ...(sanitized.paths.length > 0 ? { "agentifai.redacted": true } : {}),
      },
      payload: sanitized.value.payload,
    };
    this.enqueue(event);
    return event.eventId;
  }

  public async flush(): Promise<void> {
    if (this.flushing || this.queue.length === 0) return;
    this.flushing = true;
    if (this.timer) clearTimeout(this.timer);
    const batch = this.queue.splice(0, this.options.maxBatchSize ?? 100);
    try {
      await this.transport.send(batch);
      this.options.onDiagnostic?.({
        level: "debug",
        code: "BATCH_SENT",
        message: `Sent ${batch.length} events`,
      });
    } catch (error) {
      this.queue.unshift(...batch);
      this.options.onDiagnostic?.({
        level: "error",
        code: "TRANSPORT_FAILED",
        message: error instanceof Error ? error.message : String(error),
      });
      throw error;
    } finally {
      this.flushing = false;
      if (this.queue.length > 0) this.scheduleFlush();
    }
  }

  private enqueue(event: AgentEvent) {
    const max = this.options.maxQueueSize ?? 10_000;
    if (this.queue.length >= max) {
      this.queue.shift();
      this.options.onDiagnostic?.({
        level: "warn",
        code: "QUEUE_OVERFLOW",
        message: "Oldest event dropped from the recorder queue",
      });
    }
    this.queue.push(event);
    if (this.queue.length >= (this.options.maxBatchSize ?? 100))
      void this.flush();
    else this.scheduleFlush();
  }

  private scheduleFlush() {
    if (this.timer) return;
    this.timer = setTimeout(() => {
      this.timer = undefined;
      void this.flush().catch(() => undefined);
    }, this.options.flushIntervalMs ?? 1_000);
    this.timer.unref();
  }

  private requireContext(): Context {
    const context = contextStorage.getStore();
    if (!context)
      throw new Error("Recorder operation must run inside recorder.session()");
    return context;
  }
}

export function createAgentifAI(options: RecorderOptions): Recorder {
  return new Recorder(options);
}

function kindType(
  kind: NonNullable<EventPayload["kind"]>,
  phase: "started" | "ended",
): EventType {
  if (kind === "model" || kind === "tool") return `${kind}.${phase}`;
  return `span.${phase}`;
}
