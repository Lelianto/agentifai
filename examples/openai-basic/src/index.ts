import { createAgentifAI } from "@agentifai-oss/recorder";

const agentifai = createAgentifAI({
  endpoint: process.env["AGENTIFAI_ENDPOINT"] ?? "http://127.0.0.1:4319",
  serviceName: "support-agent",
  onDiagnostic: (diagnostic) =>
    console.log(`[agentifai:${diagnostic.level}] ${diagnostic.message}`),
});

await agentifai.session(
  { name: "Resolve support request", attributes: { environment: "example" } },
  async (session) => {
    const memory = await session.span(
      { name: "retrieve-policy", kind: "memory" },
      async (span) => {
        const result = {
          source: "refund-policy",
          score: 0.94,
          text: "Enterprise refunds require settled payment.",
        };
        span.record("memory.retrieved", result);
        return result;
      },
    );

    await session.span(
      { name: "draft-answer", kind: "model" },
      async (span) => {
        span.record("prompt.rendered", {
          messages: [
            {
              role: "user",
              content: "Can this enterprise payment be refunded?",
            },
          ],
          input: memory,
        });
        span.record("model.ended", {
          provider: "openai",
          model: "gpt-5.4",
          output: "The settled enterprise payment is eligible for review.",
          usage: { input: 183, output: 21, total: 204, source: "provider" },
          cost: {
            amount: "0.001420",
            currency: "USD",
            source: "estimated",
            pricingVersion: "example",
          },
          status: "ok",
        });
      },
    );
  },
);
