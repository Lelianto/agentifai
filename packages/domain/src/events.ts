export const EVENT_TYPES = [
  "session.started",
  "session.ended",
  "span.started",
  "span.ended",
  "prompt.rendered",
  "model.started",
  "model.chunk",
  "model.ended",
  "tool.started",
  "tool.ended",
  "memory.retrieved",
  "memory.injected",
  "error.recorded",
  "metric.recorded",
  "log.recorded",
] as const;

export type EventType = (typeof EVENT_TYPES)[number];
export type AttributeValue =
  string | number | boolean | null | AttributeValue[];

export type EventPayload = {
  name?: string;
  status?: "unset" | "ok" | "error" | "cancelled";
  kind?: "agent" | "model" | "tool" | "memory" | "workflow" | "internal";
  input?: unknown;
  output?: unknown;
  messages?: Array<{ role: string; content: string }>;
  provider?: string;
  model?: string;
  usage?: {
    input?: number;
    cachedInput?: number;
    output?: number;
    reasoning?: number;
    total?: number;
    source: "provider" | "estimated";
  };
  cost?: {
    amount: string;
    currency: "USD";
    source: "provider" | "estimated";
    pricingVersion?: string;
  };
  error?: { code?: string; message: string; stack?: string };
  score?: number;
  source?: string;
  replayPolicy?: "recorded" | "safe" | "unsafe" | "unknown";
  [key: string]: unknown;
};

export type AgentEvent = {
  schemaVersion: "1.0";
  eventId: string;
  sessionId: string;
  traceId: string;
  spanId?: string;
  parentSpanId?: string;
  producer: {
    id: string;
    version: string;
    instanceId: string;
    sequence: number;
  };
  type: EventType;
  occurredAt: string;
  observedAt: string;
  attributes: Record<string, AttributeValue>;
  payload: EventPayload;
  extensions?: Record<string, unknown>;
};

export type SessionStatus =
  "pending" | "running" | "completed" | "failed" | "cancelled" | "incomplete";

export type SessionSummary = {
  sessionId: string;
  traceId: string;
  name: string;
  agentName: string;
  status: SessionStatus;
  startedAt: string;
  endedAt?: string;
  durationMs?: number;
  eventCount: number;
  errorCount: number;
  inputTokens: number;
  outputTokens: number;
  estimatedCostUsd: string;
  provider?: string;
  model?: string;
  tags: string[];
  projectionRevision: number;
};
