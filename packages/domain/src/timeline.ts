import type { AgentEvent, SessionStatus, SessionSummary } from "./events.js";

export type TimelineItem = {
  id: string;
  parentId?: string;
  depth: number;
  kind: "agent" | "model" | "tool" | "memory" | "workflow" | "internal";
  name: string;
  status: "running" | "ok" | "error" | "cancelled" | "incomplete";
  startMs: number;
  durationMs?: number;
  eventId: string;
  badges: Array<"retry" | "redacted" | "late" | "estimated-cost">;
};

const terminalStatus = (event: AgentEvent): SessionStatus =>
  event.payload.status === "error"
    ? "failed"
    : event.payload.status === "cancelled"
      ? "cancelled"
      : "completed";

export function projectSession(events: AgentEvent[]): SessionSummary {
  if (events.length === 0) throw new Error("Cannot project an empty session");
  const ordered = [...events].sort((a, b) =>
    a.occurredAt.localeCompare(b.occurredAt),
  );
  const first = ordered[0]!;
  const started =
    ordered.find((event) => event.type === "session.started") ?? first;
  const ended = [...ordered]
    .reverse()
    .find((event) => event.type === "session.ended");
  const modelEnded = ordered.filter((event) => event.type === "model.ended");
  const errors = ordered.filter((event) => event.type === "error.recorded");
  const tags = started.attributes["tags"];
  const cost = modelEnded.reduce(
    (total, event) => total + Number(event.payload.cost?.amount ?? 0),
    0,
  );
  const usage = modelEnded.reduce(
    (total, event) => ({
      input: total.input + (event.payload.usage?.input ?? 0),
      output: total.output + (event.payload.usage?.output ?? 0),
    }),
    { input: 0, output: 0 },
  );

  return {
    sessionId: first.sessionId,
    traceId: first.traceId,
    name: String(started.payload.name ?? "Untitled session"),
    agentName: String(started.attributes["agent.name"] ?? "unknown-agent"),
    status: ended
      ? terminalStatus(ended)
      : started.type === "session.started"
        ? "running"
        : "pending",
    startedAt: started.occurredAt,
    ...(ended ? { endedAt: ended.occurredAt } : {}),
    ...(ended
      ? {
          durationMs:
            new Date(ended.occurredAt).getTime() -
            new Date(started.occurredAt).getTime(),
        }
      : {}),
    eventCount: ordered.length,
    errorCount: errors.length,
    inputTokens: usage.input,
    outputTokens: usage.output,
    estimatedCostUsd: cost.toFixed(6),
    ...(modelEnded[0]?.payload.provider
      ? { provider: String(modelEnded[0].payload.provider) }
      : {}),
    ...(modelEnded[0]?.payload.model
      ? { model: String(modelEnded[0].payload.model) }
      : {}),
    tags: Array.isArray(tags) ? tags.map(String) : [],
    projectionRevision: ordered.length,
  };
}

export function projectTimeline(events: AgentEvent[]): TimelineItem[] {
  const starts = new Map<string, AgentEvent>();
  const items: TimelineItem[] = [];
  const sorted = [...events].sort((a, b) =>
    a.occurredAt.localeCompare(b.occurredAt),
  );
  const sessionStart = new Date(sorted[0]?.occurredAt ?? 0).getTime();

  for (const event of sorted) {
    if (event.type.endsWith(".started")) {
      starts.set(event.spanId ?? event.eventId, event);
      continue;
    }
    if (!event.type.endsWith(".ended")) continue;
    const start = starts.get(event.spanId ?? "");
    if (!start) continue;
    const startMs = new Date(start.occurredAt).getTime();
    const endMs = new Date(event.occurredAt).getTime();
    items.push({
      id: event.spanId ?? event.eventId,
      ...(event.parentSpanId ? { parentId: event.parentSpanId } : {}),
      depth: 0,
      kind: start.payload.kind ?? inferKind(start.type),
      name: String(start.payload.name ?? start.type.replace(".started", "")),
      status:
        event.payload.status === "error"
          ? "error"
          : event.payload.status === "cancelled"
            ? "cancelled"
            : "ok",
      startMs: startMs - sessionStart,
      durationMs: Math.max(0, endMs - startMs),
      eventId: event.eventId,
      badges:
        event.payload.cost?.source === "estimated" ? ["estimated-cost"] : [],
    });
  }

  const byId = new Map(items.map((item) => [item.id, item]));
  for (const item of items) {
    let parentId = item.parentId;
    while (parentId && byId.has(parentId)) {
      item.depth += 1;
      parentId = byId.get(parentId)?.parentId;
    }
  }
  return items;
}

function inferKind(type: string): TimelineItem["kind"] {
  if (type.startsWith("model.")) return "model";
  if (type.startsWith("tool.")) return "tool";
  if (type.startsWith("memory.")) return "memory";
  if (type.startsWith("session.")) return "agent";
  return "internal";
}
