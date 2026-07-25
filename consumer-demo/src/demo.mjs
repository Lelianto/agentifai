import { createAgentifAI } from "@agentifai-oss/recorder";

const endpoint = process.env.AGENTIFAI_ENDPOINT ?? "http://127.0.0.1:4319";
const diagnostics = [];

const agentifai = createAgentifAI({
  endpoint,
  serviceName: "package-consumer-demo",
  onDiagnostic(diagnostic) {
    diagnostics.push(diagnostic);
    if (diagnostic.level !== "debug") {
      console.log(
        `[agentifai:${diagnostic.level}] ${diagnostic.code}: ${diagnostic.message}`,
      );
    }
  },
});

const answer = await agentifai.session(
  {
    name: "Handle demo support ticket",
    attributes: {
      environment: "local-demo",
      tags: ["package", "quickstart", "support"],
    },
  },
  async (session) => {
    const customer = await session.span(
      { name: "load-customer-context", kind: "memory" },
      async (span) => {
        const result = {
          customerId: "customer-demo-001",
          plan: "enterprise",
          paymentStatus: "settled",
        };

        span.record("memory.retrieved", {
          source: "demo-customer-database",
          score: 1,
          output: result,
        });

        return result;
      },
    );

    const policy = await session.span(
      { name: "lookup-refund-policy", kind: "tool" },
      async (span) => {
        span.record("tool.started", {
          name: "lookup_refund_policy",
          arguments: { plan: customer.plan },
        });

        const result = {
          eligible: customer.paymentStatus === "settled",
          reviewRequired: true,
        };

        span.record("tool.ended", {
          name: "lookup_refund_policy",
          status: "ok",
          output: result,
          replayPolicy: "recorded",
        });

        return result;
      },
    );

    return session.span(
      { name: "generate-support-answer", kind: "model" },
      async (span) => {
        span.record("prompt.rendered", {
          messages: [
            {
              role: "system",
              content: "Answer using the retrieved customer and policy data.",
            },
            {
              role: "user",
              content: "Can this enterprise payment be refunded?",
            },
          ],
          input: { customer, policy },
        });

        const output = policy.eligible
          ? "The payment is eligible for refund review."
          : "The payment is not currently eligible for a refund.";

        span.record("model.ended", {
          provider: "demo",
          model: "deterministic-example",
          output,
          usage: {
            input: 52,
            output: 10,
            total: 62,
            source: "estimated",
          },
          cost: {
            amount: "0.000000",
            currency: "USD",
            source: "estimated",
            pricingVersion: "local-demo",
          },
          status: "ok",
        });

        return output;
      },
    );
  },
);

const sessionsResponse = await fetch(
  `${endpoint}/api/v1/sessions?agent=package-consumer-demo&limit=1`,
);
if (!sessionsResponse.ok) {
  throw new Error(`Session query failed with HTTP ${sessionsResponse.status}`);
}

const sessions = await sessionsResponse.json();
const latest = sessions.data?.[0];

if (!latest) {
  throw new Error("The demo session was accepted but could not be queried");
}

console.log("\nDemo completed successfully");
console.log(`Answer: ${answer}`);
console.log(`Session: ${latest.sessionId}`);
console.log(`Status: ${latest.status}`);
console.log(`Events: ${latest.eventCount}`);
console.log(
  `Tokens: ${latest.inputTokens} input / ${latest.outputTokens} output`,
);
console.log(`Estimated cost: $${latest.estimatedCostUsd}`);
console.log(`Diagnostics: ${diagnostics.length}`);
console.log(`API: ${endpoint}`);
