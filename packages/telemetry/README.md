# @agentifai/telemetry

OpenTelemetry mapping boundary for canonical AgentifAI events.

```bash
npm install @agentifai/telemetry
```

```ts
import { toOpenTelemetry } from "@agentifai/telemetry";

const spans = toOpenTelemetry(events);
```

Prompt and output content is excluded unless explicitly enabled. See the [interoperability documentation](https://github.com/Lelianto/agentifai#opentelemetry-interoperability).
