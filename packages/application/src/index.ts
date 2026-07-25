import type {
  AgentEvent,
  SessionSummary,
  TimelineItem,
} from "@agentifai-oss/domain";
import {
  agentEventSchema,
  projectSession,
  projectTimeline,
} from "@agentifai-oss/domain";

export type EventRejection = { eventId: string; code: string; path?: string };
export type AcceptResult = {
  accepted: string[];
  duplicates: string[];
  rejected: EventRejection[];
};

export interface EventStore {
  append(
    events: AgentEvent[],
  ): Promise<{ accepted: string[]; duplicates: string[] }>;
  listBySession(sessionId: string): Promise<AgentEvent[]>;
  getEvent(sessionId: string, eventId: string): Promise<AgentEvent | undefined>;
  listSessionIds(): Promise<string[]>;
}

export interface ProjectionStore {
  saveSession(summary: SessionSummary): Promise<void>;
  saveTimeline(sessionId: string, items: TimelineItem[]): Promise<void>;
  listSessions(filters?: {
    status?: string;
    agent?: string;
    query?: string;
    limit?: number;
  }): Promise<SessionSummary[]>;
  getSession(sessionId: string): Promise<SessionSummary | undefined>;
  getTimeline(sessionId: string): Promise<TimelineItem[]>;
}

export interface RedactionService {
  redact<T>(value: T): { value: T; paths: string[] };
}

export class AcceptEvents {
  public constructor(
    private readonly events: EventStore,
    private readonly projections: ProjectionStore,
    private readonly redaction: RedactionService,
  ) {}

  public async execute(input: unknown[]): Promise<AcceptResult> {
    const valid: AgentEvent[] = [];
    const rejected: EventRejection[] = [];

    for (const candidate of input) {
      const id =
        isObject(candidate) && typeof candidate["eventId"] === "string"
          ? candidate["eventId"]
          : "unknown";
      const parsed = agentEventSchema.safeParse(candidate);
      if (!parsed.success) {
        const path = parsed.error.issues[0]?.path.join(".");
        rejected.push({
          eventId: id,
          code: "INVALID_SCHEMA",
          ...(path ? { path } : {}),
        });
        continue;
      }
      const sanitized = this.redaction.redact(parsed.data);
      const attributes = {
        ...sanitized.value.attributes,
        ...(sanitized.paths.length > 0 ? { "agentifai.redacted": true } : {}),
      };
      valid.push({ ...sanitized.value, attributes } as AgentEvent);
    }

    const persisted = await this.events.append(valid);
    const affected = new Set(valid.map((event) => event.sessionId));
    for (const sessionId of affected) {
      const sessionEvents = await this.events.listBySession(sessionId);
      await this.projections.saveSession(projectSession(sessionEvents));
      await this.projections.saveTimeline(
        sessionId,
        projectTimeline(sessionEvents),
      );
    }

    return { ...persisted, rejected };
  }
}

export class QuerySessions {
  public constructor(
    private readonly events: EventStore,
    private readonly projections: ProjectionStore,
  ) {}

  public list(filters?: Parameters<ProjectionStore["listSessions"]>[0]) {
    return this.projections.listSessions(filters);
  }

  public get(sessionId: string) {
    return this.projections.getSession(sessionId);
  }

  public timeline(sessionId: string) {
    return this.projections.getTimeline(sessionId);
  }

  public event(sessionId: string, eventId: string) {
    return this.events.getEvent(sessionId, eventId);
  }

  public export(sessionId: string) {
    return this.events.listBySession(sessionId);
  }
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}
