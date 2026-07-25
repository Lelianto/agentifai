import { describe, expect, it } from "vitest";
import type { AgentEvent } from "@agentifai-oss/domain";
import { createAgentifAI, Redactor, type Transport } from "./index.js";

class MemoryTransport implements Transport {
  public readonly events: AgentEvent[] = [];
  public async send(events: AgentEvent[]) {
    this.events.push(...events);
  }
}

describe("recorder", () => {
  it("records balanced session and model spans", async () => {
    const transport = new MemoryTransport();
    const recorder = createAgentifAI({ serviceName: "test", transport });
    await recorder.session({ name: "run" }, async (session) => {
      await session.span({ name: "generate", kind: "model" }, async () => "ok");
    });
    expect(transport.events.map((event) => event.type)).toEqual([
      "session.started",
      "model.started",
      "model.ended",
      "session.ended",
    ]);
  });

  it("redacts sensitive keys and credential-shaped strings", () => {
    const result = new Redactor().redact({
      authorization: "fixture authorization value",
      message: `key sk-${"a".repeat(26)}`,
    });
    expect(result.value.authorization).toContain("REDACTED");
    expect(result.value.message).not.toContain(`sk-${"a".repeat(26)}`);
    expect(result.paths).toHaveLength(2);
  });
});
