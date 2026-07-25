# @agentifai-oss/recorder

TypeScript recorder SDK for AgentifAI.

```bash
npm install @agentifai-oss/recorder
```

```ts
import { createAgentifAI } from "@agentifai-oss/recorder";

const agentifai = createAgentifAI({
  endpoint: "http://127.0.0.1:4319",
  serviceName: "support-agent",
});

await agentifai.session({ name: "answer-ticket" }, async (session) => {
  await session.span({ name: "draft-answer", kind: "model" }, async () => {
    // Run your model operation.
  });
});
```

The SDK provides async context propagation, batching, bounded buffering, diagnostics, and client-side secret redaction. See the [full documentation](https://github.com/Lelianto/agentifai#recorder-api).
