import { describe, expect, it } from "vitest";
import {
  agentEventSchema,
  projectSession,
  projectTimeline,
  type AgentEvent,
} from "./index.js";

const base: AgentEvent = {
  schemaVersion: "1.0",
  eventId: "0195de64-9f80-7777-8888-111111111111",
  sessionId: "0195de64-9f80-7777-8888-222222222222",
  traceId: "0123456789abcdef0123456789abcdef",
  spanId: "0123456789abcdef",
  producer: {
    id: "test",
    version: "0.1.0",
    instanceId: "fixture",
    sequence: 0,
  },
  type: "session.started",
  occurredAt: "2026-07-25T10:00:00.000Z",
  observedAt: "2026-07-25T10:00:00.001Z",
  attributes: { "agent.name": "fixture-agent", tags: ["test"] },
  payload: { name: "fixture", kind: "agent" },
};

describe("canonical event", () => {
  it("validates and projects a completed session", () => {
    const end: AgentEvent = {
      ...base,
      eventId: "0195de64-9f80-7777-8888-333333333333",
      producer: { ...base.producer, sequence: 1 },
      type: "session.ended",
      occurredAt: "2026-07-25T10:00:02.000Z",
      payload: { name: "fixture", kind: "agent", status: "ok" },
    };
    expect(agentEventSchema.safeParse(base).success).toBe(true);
    expect(projectSession([base, end])).toMatchObject({
      status: "completed",
      durationMs: 2000,
      eventCount: 2,
    });
    expect(projectTimeline([base, end])).toHaveLength(1);
  });

  it("rejects unknown schema versions", () => {
    expect(
      agentEventSchema.safeParse({ ...base, schemaVersion: "2.0" }).success,
    ).toBe(false);
  });
});
