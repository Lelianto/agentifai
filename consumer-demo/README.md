# AgentifAI package consumer demo

This is a standalone consumer project. It installs the public
`@agentifai-oss/recorder` and `@agentifai-oss/cli` packages from npm instead of
using the monorepo workspaces.

## Run

Terminal 1:

```bash
npm install
npm run agentifai
```

Terminal 2:

```bash
npm run demo
```

The demo records a deterministic support-agent run containing:

- customer memory retrieval;
- a refund-policy tool call;
- the rendered model prompt;
- model output, token usage, and estimated cost;
- nested span and session lifecycle events.

No model API key or external service is required.

## Inspect the API

```bash
curl "http://127.0.0.1:4319/api/v1/sessions?agent=package-consumer-demo"
```

Check server health:

```bash
npm run doctor
```

The local SQLite database is stored at `.agentifai/agentifai.db`.
