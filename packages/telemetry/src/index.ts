import type { AgentEvent } from "@agentifai-oss/domain";

export type OTelSpanLike = {
  traceId: string;
  spanId: string;
  parentSpanId?: string;
  name: string;
  startTimeUnixNano: string;
  endTimeUnixNano?: string;
  attributes: Record<string, string | number | boolean>;
  events: Array<{
    name: string;
    timeUnixNano: string;
    attributes: Record<string, string>;
  }>;
};

export function toOpenTelemetry(
  events: AgentEvent[],
  includeContent = false,
): OTelSpanLike[] {
  const starts = new Map<string, AgentEvent>();
  const spans: OTelSpanLike[] = [];
  for (const event of [...events].sort((a, b) =>
    a.occurredAt.localeCompare(b.occurredAt),
  )) {
    if (event.type.endsWith(".started") && event.spanId)
      starts.set(event.spanId, event);
    if (!event.type.endsWith(".ended") || !event.spanId) continue;
    const start = starts.get(event.spanId);
    if (!start) continue;
    spans.push({
      traceId: event.traceId,
      spanId: event.spanId,
      ...(event.parentSpanId ? { parentSpanId: event.parentSpanId } : {}),
      name: String(start.payload.name ?? start.type),
      startTimeUnixNano: toUnixNano(start.occurredAt),
      endTimeUnixNano: toUnixNano(event.occurredAt),
      attributes: {
        "agentifai.event.type": start.type,
        "agentifai.span.kind": String(start.payload.kind ?? "internal"),
        ...(start.payload.provider
          ? { "gen_ai.system": String(start.payload.provider) }
          : {}),
        ...(start.payload.model
          ? { "gen_ai.request.model": String(start.payload.model) }
          : {}),
        ...(includeContent && start.payload.input
          ? { "agentifai.input": JSON.stringify(start.payload.input) }
          : {}),
      },
      events: [],
    });
  }
  return spans;
}

function toUnixNano(value: string): string {
  return (BigInt(new Date(value).getTime()) * 1_000_000n).toString();
}
