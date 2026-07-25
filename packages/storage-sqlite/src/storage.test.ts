import { afterEach, describe, expect, it } from "vitest";
import type { AgentEvent } from "@agentifai-oss/domain";
import { SQLiteStore } from "./index.js";

let store: SQLiteStore | undefined;
afterEach(() => store?.close());

describe("SQLiteStore", () => {
  it("deduplicates event IDs", async () => {
    store = new SQLiteStore(":memory:");
    const event: AgentEvent = {
      schemaVersion: "1.0",
      eventId: "0195de64-9f80-7777-8888-111111111111",
      sessionId: "0195de64-9f80-7777-8888-222222222222",
      traceId: "0123456789abcdef0123456789abcdef",
      producer: {
        id: "test",
        version: "0.1.0",
        instanceId: "fixture",
        sequence: 0,
      },
      type: "session.started",
      occurredAt: "2026-07-25T10:00:00.000Z",
      observedAt: "2026-07-25T10:00:00.001Z",
      attributes: {},
      payload: { name: "fixture" },
    };
    expect((await store.append([event])).accepted).toEqual([event.eventId]);
    expect((await store.append([event])).duplicates).toEqual([event.eventId]);
  });
});
