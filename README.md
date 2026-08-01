<div align="center">

# AgentifAI

### OpenTelemetry & DevTools for AI Agents

Inspect every prompt, model call, memory retrieval, tool invocation, token, error, dollar, and millisecond—without locking your application to one agent framework.

[![CI](https://github.com/Lelianto/agentifai/actions/workflows/ci.yml/badge.svg)](https://github.com/Lelianto/agentifai/actions/workflows/ci.yml)
[![CodeQL](https://github.com/Lelianto/agentifai/actions/workflows/codeql.yml/badge.svg)](https://github.com/Lelianto/agentifai/actions/workflows/codeql.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-b6f36a.svg)](./LICENSE)
[![Node.js](https://img.shields.io/badge/Node.js-%3E%3D22.13-72a7ff.svg)](https://nodejs.org/)
[![npm recorder](https://img.shields.io/npm/v/@agentifai-oss/recorder?label=%40agentifai-oss%2Frecorder&color=cb3837)](https://www.npmjs.com/package/@agentifai-oss/recorder)
[![Plugin API](https://img.shields.io/badge/plugin_API-0.1-ad85ff.svg)](./docs/foundation/TDD.md#9-plugin-api)
[![OpenTelemetry](https://img.shields.io/badge/OpenTelemetry-compatible-f5b64d.svg)](./docs/foundation/TDD.md#13-opentelemetry-mapping)

[Live Inspector](https://agentifai-devtools.lelianto-eko.chatgpt.site) ·
[Quick Start](#quick-start) ·
[Documentation](#documentation) ·
[Architecture](#architecture) ·
[Roadmap](./ROADMAP.md) ·
[Contributing](./CONTRIBUTING.md)

</div>

![AgentifAI — OpenTelemetry and DevTools for AI Agents](./apps/web/public/og.png)

> [!IMPORTANT]
> AgentifAI is under active development. The canonical event and plugin contracts are currently `0.1` and may evolve before the stable `1.0` release.

## Why AgentifAI?

Traditional application telemetry can tell you that a request failed. It usually cannot explain:

- which system, developer, or user prompt produced the behavior;
- which memories and retrieved documents entered the model context;
- why a tool was called repeatedly or with the wrong arguments;
- which model operation consumed the most time, tokens, or money;
- what changed between a successful and a failed run;
- whether a run can be replayed without repeating destructive side effects;
- how executions from different agent frameworks compare.

AgentifAI introduces a vendor-neutral agent event model and turns those events into an information-dense debugging workflow inspired by browser developer tools. It complements general-purpose observability rather than replacing it.

```text
Chrome DevTools       OpenTelemetry          Agent semantics
timeline + waterfall  traces + correlation  prompts + tools + memory
          \                 |                 /
           \                |                /
            └────────── AgentifAI ──────────┘
```

## Highlights

| Capability                   | What it provides                                                               |
| ---------------------------- | ------------------------------------------------------------------------------ |
| **Session recorder**         | Captures prompts, model calls, tools, memory, errors, latency, usage, and cost |
| **Execution waterfall**      | Nested, duration-aware view of an agent run                                    |
| **Typed inspector**          | Purpose-built prompt, model, tool, memory, and error details                   |
| **Framework-neutral schema** | One canonical format with namespaced provider extensions                       |
| **OpenTelemetry bridge**     | Preserves trace/span correlation without reducing the domain to OTLP           |
| **Local-first storage**      | Zero-configuration SQLite with an adapter boundary for PostgreSQL              |
| **Live updates**             | WebSocket session deltas after durable event acceptance                        |
| **Safe by default**          | Client and server redaction, payload limits, and loopback binding              |
| **Plugin API**               | Public adapter contract with explicit capabilities and compatibility versions  |
| **Portable export**          | Canonical, versioned JSON sessions for analysis and migration                  |

## What can you use it for?

AgentifAI is useful anywhere an AI agent performs several steps and a normal application log is no longer enough to explain the result.

| Use case                         | How AgentifAI helps                                                                  |
| -------------------------------- | ------------------------------------------------------------------------------------ |
| Debug an unreliable agent        | Reconstruct prompts, model calls, memory retrievals, tools, errors, and timing       |
| Investigate high latency or cost | Find the slowest spans and correlate latency with tokens and estimated/provider cost |
| Develop tools and workflows      | Inspect arguments, outputs, nested operations, and repeated tool calls               |
| Compare agent implementations    | Normalize different providers and frameworks into the same canonical event model     |
| Build provider integrations      | Use a versioned plugin contract instead of importing internal implementation files   |
| Export agent telemetry           | Convert AgentifAI events into OpenTelemetry-compatible records                       |
| Run local observability          | Store traces in a local SQLite database without provisioning a hosted backend        |
| Create reproducible bug reports  | Export a sanitized, versioned session without rerunning destructive operations       |

## Project status

AgentifAI currently implements the complete v0.1 foundation.

### Available now

- [x] Canonical `AgentEvent` schema v1
- [x] TypeScript recorder SDK
- [x] Async session/span correlation
- [x] Batched HTTP transport with bounded buffering
- [x] Client-side and ingestion-side redaction
- [x] Fastify REST API
- [x] Native WebSocket live-update protocol
- [x] Append-only SQLite event store
- [x] Idempotent event ingestion
- [x] Session and timeline projections
- [x] Interactive waterfall inspector
- [x] Session filtering and search UI
- [x] Prompt, input, output, and raw JSON inspection
- [x] Token and estimated-cost aggregation
- [x] Canonical JSON export
- [x] OpenTelemetry mapping
- [x] Plugin API
- [x] OpenAI reference adapter
- [x] Runnable reference example
- [x] CI, CodeQL, Dependabot, and OSS governance files

### Next

- [ ] Python SDK
- [ ] PostgreSQL storage adapter
- [ ] Session diff
- [ ] Simulation-first replay
- [ ] Indexed full-text search
- [ ] LangGraph and MCP plugins
- [ ] Model benchmarks and cost dashboards
- [ ] Multi-user workspaces

See the detailed [roadmap](./ROADMAP.md) and [supported providers](./SUPPORTED_PROVIDERS.md).

## Table of contents

- [Quick start](#quick-start)
- [Published packages](#published-packages)
- [Package access and permissions](#package-access-and-permissions)
- [Instrument your first run](#instrument-your-first-run)
- [Recorder API](#recorder-api)
- [Canonical event model](#canonical-event-model)
- [HTTP and WebSocket APIs](#http-and-websocket-apis)
- [Plugin system](#plugin-system)
- [OpenTelemetry interoperability](#opentelemetry-interoperability)
- [Architecture](#architecture)
- [Repository structure](#repository-structure)
- [Configuration](#configuration)
- [Security and privacy](#security-and-privacy)
- [Performance model](#performance-model)
- [Development](#development)
- [Testing](#testing)
- [Documentation](#documentation)
- [Contributing](#contributing)
- [Support](#support)
- [License](#license)

## Quick start

### Requirements

- Node.js `22.13` or newer
- npm `10` or newer
- macOS, Linux, or Windows with a Node-supported SQLite runtime

### 1. Start the local AgentifAI server

No clone or global installation is required:

```bash
npx @agentifai-oss/cli dev
```

The server starts on `http://127.0.0.1:4319` and stores events in `.agentifai/agentifai.db`.

Verify it:

```bash
curl http://127.0.0.1:4319/health/ready
```

Expected response:

```json
{
  "status": "ready",
  "storage": "sqlite"
}
```

### 2. Install the recorder in your agent project

```bash
npm install @agentifai-oss/recorder
```

The package is public. Consumers do not need an npm account, organization membership, an API key, or access to this repository.

### 3. Record an agent run

```ts
import { createAgentifAI } from "@agentifai-oss/recorder";

const agentifai = createAgentifAI({
  endpoint: "http://127.0.0.1:4319",
  serviceName: "my-agent",
});

await agentifai.session({ name: "answer-question" }, async (session) => {
  return session.span(
    { name: "generate-answer", kind: "model" },
    async (span) => {
      span.record("prompt.rendered", {
        messages: [{ role: "user", content: "Explain this repository." }],
      });

      return callYourModel();
    },
  );
});
```

### 4. Open the inspector

Use the [hosted inspector](https://agentifai-devtools.lelianto-eko.chatgpt.site), or run the web application from source as described in [development setup](#development).

> [!NOTE]
> The hosted inspector is a demonstration interface. A server bound to `127.0.0.1` is only reachable from your machine; do not expose local trace data publicly just to connect it to a hosted UI.

For a complete no-API-key example installed from the public npm registry, see
the [standalone package consumer demo](./consumer-demo/README.md).

## Published packages

All official JavaScript packages use the public npm scope [`@agentifai-oss`](https://www.npmjs.com/org/agentifai-oss), are ESM-first, include TypeScript declarations, and currently share version `0.1.0`.

| Package                                                                                        | Install                               | Use it when you need                                                      |
| ---------------------------------------------------------------------------------------------- | ------------------------------------- | ------------------------------------------------------------------------- |
| [`@agentifai-oss/recorder`](https://www.npmjs.com/package/@agentifai-oss/recorder)             | `npm i @agentifai-oss/recorder`       | The main SDK for recording sessions, spans, prompts, tools, and model use |
| [`@agentifai-oss/cli`](https://www.npmjs.com/package/@agentifai-oss/cli)                       | `npm i -D @agentifai-oss/cli`         | Local server startup, diagnostics, session export, and version checks     |
| [`@agentifai-oss/server`](https://www.npmjs.com/package/@agentifai-oss/server)                 | `npm i @agentifai-oss/server`         | Embedding or configuring the Fastify ingestion/query server               |
| [`@agentifai-oss/domain`](https://www.npmjs.com/package/@agentifai-oss/domain)                 | `npm i @agentifai-oss/domain`         | Canonical event types, Zod schemas, and timeline projections              |
| [`@agentifai-oss/plugin-api`](https://www.npmjs.com/package/@agentifai-oss/plugin-api)         | `npm i @agentifai-oss/plugin-api`     | Building provider or framework adapters against the public plugin API     |
| [`@agentifai-oss/openai`](https://www.npmjs.com/package/@agentifai-oss/openai)                 | `npm i @agentifai-oss/openai`         | Using or studying the OpenAI reference adapter                            |
| [`@agentifai-oss/telemetry`](https://www.npmjs.com/package/@agentifai-oss/telemetry)           | `npm i @agentifai-oss/telemetry`      | Mapping canonical events to OpenTelemetry-compatible data                 |
| [`@agentifai-oss/storage-sqlite`](https://www.npmjs.com/package/@agentifai-oss/storage-sqlite) | `npm i @agentifai-oss/storage-sqlite` | Using the append-only SQLite event and projection store directly          |
| [`@agentifai-oss/application`](https://www.npmjs.com/package/@agentifai-oss/application)       | `npm i @agentifai-oss/application`    | Implementing custom servers/storage using AgentifAI use cases and ports   |

Most applications only need the recorder and the CLI:

```bash
npm install @agentifai-oss/recorder
npm install --save-dev @agentifai-oss/cli
```

Then add convenient project scripts:

```json
{
  "scripts": {
    "agentifai": "agentifai dev",
    "agentifai:doctor": "agentifai doctor",
    "agentifai:export": "agentifai export"
  }
}
```

### CLI access

Run without installing:

```bash
npx @agentifai-oss/cli dev
```

Or use a local development dependency:

```bash
npm install --save-dev @agentifai-oss/cli
npx agentifai doctor
```

Available commands:

| Command                                | Purpose                                            |
| -------------------------------------- | -------------------------------------------------- |
| `agentifai dev`                        | Start the local API server                         |
| `agentifai start`                      | Start the server                                   |
| `agentifai doctor`                     | Check Node.js, database path, and server readiness |
| `agentifai export <session-id>`        | Export a canonical JSON session                    |
| `agentifai version`                    | Print the installed CLI version                    |
| `agentifai dev --host … --port …`      | Override the bind host and port                    |
| `agentifai dev --database ./traces.db` | Override the SQLite database path                  |

## Package access and permissions

There are two different kinds of access:

1. **Using packages.** All `@agentifai-oss/*` packages listed above are public. Anyone can install them from npm without joining the organization.
2. **Publishing packages.** Only authorized maintainers in the npm organization can publish a new version. Regular contributors should submit pull requests and do not need npm publish access.

```text
Package consumer  ── npm install ──> public @agentifai-oss packages
Contributor       ── pull request ─> GitHub review + CI
Maintainer        ── approved release workflow ──> npm publish
```

Recommended organization roles:

| Role                 | Recommended access                                           |
| -------------------- | ------------------------------------------------------------ |
| Package consumer     | Public read/install access only                              |
| External contributor | GitHub fork and pull request                                 |
| Project collaborator | GitHub repository role appropriate to their responsibilities |
| Release maintainer   | npm organization team with package write access              |
| Organization owner   | Account, membership, recovery, and release administration    |

Keep the npm `owner` role limited to a small number of trusted maintainers. A large contributor community does not require broad npm publishing rights.

## Development quick start

To work on AgentifAI itself, clone the repository:

```bash
git clone https://github.com/Lelianto/agentifai.git
cd agentifai
npm install
npm --prefix apps/web install
```

Start the ingestion server:

```bash
npm run dev
```

The server starts on:

```text
http://127.0.0.1:4319
```

Health checks:

```bash
curl http://127.0.0.1:4319/health/live
curl http://127.0.0.1:4319/health/ready
```

Start the inspector in a second terminal:

```bash
npm run dev:web
```

Open the local URL printed by the web development server.

Send a reference trace in a third terminal:

```bash
npm --workspace @agentifai-oss/example-openai-basic start
```

The example records a complete session with memory retrieval, prompt rendering, model usage, output, tokens, estimated cost, and a terminal session event.

## Instrument your first run

```ts
import { createAgentifAI } from "@agentifai-oss/recorder";

const agentifai = createAgentifAI({
  endpoint: "http://127.0.0.1:4319",
  serviceName: "support-agent",
  onDiagnostic(diagnostic) {
    if (diagnostic.level !== "debug") {
      console.warn(`[agentifai:${diagnostic.code}] ${diagnostic.message}`);
    }
  },
});

await agentifai.session(
  {
    name: "answer-ticket",
    attributes: {
      environment: "development",
      tags: ["support", "refund"],
    },
  },
  async (session) => {
    const policy = await session.span(
      { name: "retrieve-refund-policy", kind: "memory" },
      async (memorySpan) => {
        const result = await retrievePolicy();

        memorySpan.record("memory.retrieved", {
          source: "refund-policy",
          score: result.score,
          output: result.document,
        });

        return result;
      },
    );

    return session.span(
      { name: "draft-answer", kind: "model" },
      async (modelSpan) => {
        modelSpan.record("prompt.rendered", {
          messages: [
            {
              role: "user",
              content: "Is this enterprise payment eligible for a refund?",
            },
          ],
          input: policy,
        });

        return generateAnswer(policy);
      },
    );
  },
);
```

The recorder automatically:

1. creates session, trace, span, event, producer, and sequence identifiers;
2. propagates nested context through asynchronous operations;
3. redacts known secrets and sensitive keys;
4. batches events and sends them using at-least-once delivery;
5. bounds its queue to protect the host application;
6. emits a terminal session event on success or failure.

## Recorder API

### `createAgentifAI(options)`

| Option            | Type                     | Default                   | Description                       |
| ----------------- | ------------------------ | ------------------------- | --------------------------------- |
| `serviceName`     | `string`                 | required                  | Stable agent or service identity  |
| `endpoint`        | `string`                 | `http://127.0.0.1:4319`   | AgentifAI server URL              |
| `producerId`      | `string`                 | `@agentifai-oss/recorder` | Event producer identity           |
| `producerVersion` | `string`                 | `0.1.0`                   | Producer version                  |
| `flushIntervalMs` | `number`                 | `1000`                    | Maximum normal batching delay     |
| `maxBatchSize`    | `number`                 | `100`                     | Events sent per batch             |
| `maxQueueSize`    | `number`                 | `10000`                   | In-memory event limit             |
| `headers`         | `Record<string, string>` | `{}`                      | Additional ingestion headers      |
| `transport`       | `Transport`              | HTTP transport            | Custom delivery adapter           |
| `onDiagnostic`    | `(event) => void`        | —                         | SDK health and drop notifications |

### `recorder.session(metadata, operation)`

Creates the root session and trace context. The callback receives the same recorder scoped to that session.

### `recorder.span(descriptor, operation)`

Records a nested operation and guarantees a terminal event for success or failure.

Supported span kinds:

```ts
type SpanKind = "agent" | "model" | "tool" | "memory" | "workflow" | "internal";
```

### `recorder.record(type, payload, attributes?)`

Records a canonical event inside the active session context.

```ts
span.record(
  "tool.ended",
  {
    name: "lookup_transaction",
    status: "ok",
    output: { status: "settled" },
    replayPolicy: "recorded",
  },
  {
    "tool.version": "2.1.0",
  },
);
```

### `recorder.flush()`

Immediately sends queued events. Session completion calls it automatically.

## Canonical event model

Every record uses a versioned envelope:

```ts
type AgentEvent = {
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
```

### Event families

| Family       | Events                                              |
| ------------ | --------------------------------------------------- |
| Session      | `session.started`, `session.ended`                  |
| Generic span | `span.started`, `span.ended`                        |
| Prompt       | `prompt.rendered`                                   |
| Model        | `model.started`, `model.chunk`, `model.ended`       |
| Tool         | `tool.started`, `tool.ended`                        |
| Memory       | `memory.retrieved`, `memory.injected`               |
| Diagnostics  | `error.recorded`, `metric.recorded`, `log.recorded` |

### Delivery and ordering

- Delivery is **at least once**.
- Acceptance is idempotent by `eventId`.
- Producer sequence is monotonic within one recorder instance.
- Wall-clock timestamps support display and cross-process correlation.
- Events may arrive late or out of order.
- The append-only log is authoritative; summaries and timelines are rebuildable projections.

### Cost provenance

Cost is never represented as an unqualified number:

```ts
type Cost = {
  amount: string;
  currency: "USD";
  source: "provider" | "estimated";
  pricingVersion?: string;
};
```

The inspector must not present estimated cost as provider-reported cost.

## HTTP and WebSocket APIs

The public API is versioned under `/api/v1`.

### REST

| Method | Endpoint                               | Purpose                                          |
| ------ | -------------------------------------- | ------------------------------------------------ |
| `POST` | `/api/v1/events:batch`                 | Validate, redact, deduplicate, and append events |
| `GET`  | `/api/v1/sessions`                     | List and filter session summaries                |
| `GET`  | `/api/v1/sessions/:id`                 | Read one projected session                       |
| `GET`  | `/api/v1/sessions/:id/timeline`        | Read the execution waterfall projection          |
| `GET`  | `/api/v1/sessions/:id/events/:eventId` | Read one sanitized event                         |
| `GET`  | `/api/v1/sessions/:id/export`          | Download canonical JSON                          |
| `GET`  | `/health/live`                         | Process liveness                                 |
| `GET`  | `/health/ready`                        | Storage readiness                                |

### Batch ingestion

```bash
curl -X POST http://127.0.0.1:4319/api/v1/events:batch \
  -H "content-type: application/json" \
  -d '{
    "batchId": "0195de64-9f80-7777-8888-111111111111",
    "sentAt": "2026-07-25T10:00:00.000Z",
    "events": []
  }'
```

Batch responses distinguish accepted, duplicate, and rejected events. One malformed event does not discard valid peer events.

### Session filters

```bash
curl "http://127.0.0.1:4319/api/v1/sessions?status=failed&agent=support-agent&query=refund&limit=50"
```

### Live updates

Connect to:

```text
ws://127.0.0.1:4319/api/v1/live
```

Subscribe:

```json
{
  "type": "subscribe.session",
  "sessionId": "0195de64-9f80-7777-8888-222222222222"
}
```

Server messages include `apiVersion`, session identity, and projection revision. Clients refetch if they detect a revision gap.

## Plugin system

Plugins translate provider or framework lifecycle hooks into canonical recorder operations. They do not bypass validation, redaction, batching, or context propagation.

### Manifest

```ts
const manifest = {
  id: "@agentifai-oss/example-provider",
  version: "0.1.0",
  pluginApi: ">=0.1 <0.2",
  kind: ["provider"],
  capabilities: ["capture.model", "capture.streaming", "capture.cost"],
  source: {
    name: "example-provider",
    versions: ">=1",
  },
};
```

### Contract

```ts
interface AgentifAIPlugin<TConfig = unknown> {
  readonly manifest: PluginManifest;
  create(context: PluginContext, config: TConfig): PluginInstance;
}

interface PluginInstance {
  start(): void | Promise<void>;
  stop(): void | Promise<void>;
}
```

Plugin rules:

- use only public package exports;
- declare compatibility against `pluginApi`, not the application version;
- namespace provider-specific extensions;
- treat source payloads as untrusted;
- never log unredacted provider requests;
- preserve stable tool-call and model-response correlation;
- degrade safely when the recorder is unavailable.

See the full [plugin technical design](./docs/foundation/TDD.md#9-plugin-api) and the [OpenAI reference adapter](./plugins/openai/src/index.ts).

## OpenTelemetry interoperability

AgentifAI preserves OpenTelemetry trace and span identity while retaining a richer agent-specific domain model.

| AgentifAI                         | OpenTelemetry                       |
| --------------------------------- | ----------------------------------- |
| Session trace ID                  | Trace ID                            |
| Operation lifecycle               | Span                                |
| Prompt/model/tool/memory metadata | Span attributes and events          |
| Structured log event              | Log record                          |
| Token and cost measurement        | Metrics and span attributes         |
| Provider extension                | Namespaced `agentifai.*` attributes |

Prompt and output content is excluded from general-purpose telemetry by default because external backends may use different retention and access policies.

The mapping implementation lives in [`packages/telemetry`](./packages/telemetry/src/index.ts).

## Architecture

AgentifAI is a local-first modular monolith with clean dependency direction.

```mermaid
flowchart LR
  A["Agent application"] --> B["SDK / framework adapter"]
  B --> C["Client redaction + batch buffer"]
  C --> D["Fastify ingestion API"]
  D --> E[("Append-only SQLite event store")]
  E --> F["Session + timeline projections"]
  F --> G["REST queries"]
  F --> H["WebSocket deltas"]
  G --> I["DevTools inspector"]
  H --> I
  B -. "Trace correlation" .-> J["OpenTelemetry"]
  D -. "Optional export" .-> J
```

### Dependency rule

```text
presentation / infrastructure  →  application  →  domain
```

The domain package does not import:

- Fastify or any HTTP framework;
- SQLite, PostgreSQL, Prisma, or a query builder;
- React or presentation components;
- OpenAI or another provider SDK;
- OpenTelemetry libraries.

Application use cases depend on storage and policy ports. Infrastructure packages implement those ports.

### Why an append-only event log?

- agent telemetry arrives incrementally;
- events may be duplicated, late, or out of order;
- immutable evidence is valuable during debugging;
- new summaries and visualizations can be reprojected;
- diff and replay require original execution history.

### Why SQLite first?

SQLite provides a zero-configuration local workflow. Storage is still isolated behind `EventStore` and `ProjectionStore`, allowing PostgreSQL and analytical adapters to share contract tests later.

Read:

- [Product Requirements Document](./docs/foundation/PRD.md)
- [Architecture Decision Record](./docs/foundation/ADR.md)
- [Technical Design Document](./docs/foundation/TDD.md)
- [Architecture index](./ARCHITECTURE.md)

## Repository structure

```text
agentifai/
├── apps/
│   ├── server/                 # Fastify ingestion and query API
│   └── web/                    # React 19 / Next.js 16 inspector
├── packages/
│   ├── application/            # Use cases and infrastructure ports
│   ├── domain/                 # Canonical events, schemas, projections
│   ├── plugin-api/             # Public integration contract
│   ├── recorder/               # SDK, context, batching, redaction
│   ├── storage-sqlite/         # SQLite event and projection stores
│   └── telemetry/              # OpenTelemetry mapping boundary
├── plugins/
│   └── openai/                 # Reference provider adapter
├── examples/
│   └── openai-basic/           # Runnable instrumentation example
├── docs/
│   └── foundation/             # PRD, ADR, and TDD
├── .github/                    # CI, CodeQL, templates, Dependabot
└── package.json                # Workspace scripts and quality gates
```

## Configuration

### Server environment

| Variable             | Default        | Description             |
| -------------------- | -------------- | ----------------------- |
| `AGENTIFAI_HOST`     | `127.0.0.1`    | Bind address            |
| `AGENTIFAI_PORT`     | `4319`         | REST and WebSocket port |
| `AGENTIFAI_DATABASE` | `agentifai.db` | SQLite database path    |

Example:

```bash
AGENTIFAI_HOST=127.0.0.1 \
AGENTIFAI_PORT=4319 \
AGENTIFAI_DATABASE=./data/agentifai.db \
npm run dev
```

> [!WARNING]
> Local mode may run without authentication when bound to loopback. Do not bind AgentifAI to a public interface without adding authentication, transport security, and deployment-specific access controls.

## Security and privacy

AI traces can contain prompts, personal information, credentials, proprietary documents, and tool outputs. Treat them as sensitive application data.

AgentifAI uses defense in depth:

1. **Client redaction** removes known sensitive fields before transport.
2. **Server redaction** applies authoritative policy before persistence.
3. **Credential pattern detection** masks common bearer and API-key formats.
4. **Depth and size limits** constrain untrusted structured payloads.
5. **Loopback binding** is the default server exposure.
6. **Content-minimized OTel export** avoids sending prompts by default.
7. **No provider secrets** are required or stored by AgentifAI.

Sensitive key detection includes authorization headers, cookies, API keys, secrets, passwords, and tokens. Domain-specific capture rules remain the deployer's responsibility.

AgentifAI does **not** capture hidden model chain-of-thought. It may record provider-visible summaries or explicitly supplied reasoning fields, but it never requests or reconstructs private reasoning.

Before production use:

- define capture allowlists;
- configure authentication and TLS;
- define retention and deletion policies;
- encrypt storage and backups;
- restrict database and inspector access;
- test organization-specific PII patterns;
- review plugin and dependency provenance.

Report vulnerabilities privately according to [SECURITY.md](./SECURITY.md).

## Replay safety

Replay execution is planned for v0.2. Its contract is already reflected in recorded tool metadata.

Tool replay policies:

| Policy     | Behavior                                     |
| ---------- | -------------------------------------------- |
| `recorded` | Reuse the previously captured output         |
| `safe`     | May execute after explicit user confirmation |
| `unsafe`   | Never execute automatically                  |
| `unknown`  | Treated as unsafe                            |

Replay will default to simulation, create a new linked session, resolve secrets at execution time, and never claim that stepping backward reverses real-world side effects.

## Performance model

The architecture is designed for large sessions:

- SDK batching avoids one network request per event.
- Queue limits prevent unbounded host memory growth.
- Event acceptance is idempotent.
- Raw events remain append-only.
- Session and timeline reads use derived projections.
- Session list and timeline APIs are independently queryable.
- The inspector renders selected details on demand.
- Timeline layout supports segmented and virtualized evolution.

v0.1 engineering targets:

| Measure                             |                     Target |
| ----------------------------------- | -------------------------: |
| SDK overhead excluding transport    |         p95 `< 5 ms/event` |
| Local ingestion                     | `1,000 events/s` sustained |
| 10,000-event timeline interactivity |              `< 2 seconds` |
| Core branch coverage                |                    `≥ 80%` |
| Primary workflow accessibility      |                WCAG 2.2 AA |

These are release acceptance targets, not hosted service-level agreements.

## Development

### Install dependencies

```bash
npm install
npm --prefix apps/web install
```

### Common commands

| Command                      | Purpose                                        |
| ---------------------------- | ---------------------------------------------- |
| `npm run dev`                | Start the API server in watch mode             |
| `npm run dev:web`            | Start the inspector                            |
| `npm run typecheck`          | Run strict project-reference TypeScript checks |
| `npm run lint`               | Run ESLint                                     |
| `npm run test`               | Run domain, recorder, and storage tests        |
| `npm run format:check`       | Verify formatting                              |
| `npm run check`              | Run all source quality gates                   |
| `npm run build`              | Build packages and production inspector        |
| `npm --prefix apps/web test` | Build and server-render test the inspector     |

### Run with an isolated test database

```bash
AGENTIFAI_DATABASE=/tmp/agentifai-test.db npm run dev
```

### Package boundaries

Do not import another package using a path such as:

```ts
// Do not do this
import { something } from "../../packages/domain/src/internal";
```

Use public workspace exports:

```ts
import { agentEventSchema } from "@agentifai-oss/domain";
```

## Testing

The current validation stack covers:

- canonical event schema validation;
- session and waterfall projections;
- balanced recorder lifecycle;
- secret redaction;
- SQLite idempotency;
- strict TypeScript boundaries;
- lint rules;
- production web compilation;
- server-rendered inspector content and metadata;
- end-to-end SDK → ingestion → SQLite → projection → query behavior.

Run the complete local gate:

```bash
npm run check
npm run build
npm --prefix apps/web test
```

Pull requests run CI on Node.js `22.13`.

## Error model

Public API failures use stable codes:

| Code                         | Meaning                                          |
| ---------------------------- | ------------------------------------------------ |
| `INVALID_SCHEMA`             | Request or event does not match the API contract |
| `UNSUPPORTED_SCHEMA_VERSION` | Event major version is not supported             |
| `PAYLOAD_TOO_LARGE`          | Batch or field exceeds configured limits         |
| `UNAUTHORIZED`               | Authentication failed                            |
| `SESSION_NOT_FOUND`          | Requested session does not exist                 |
| `EVENT_NOT_FOUND`            | Requested event does not exist                   |
| `STORAGE_UNAVAILABLE`        | Persistence is temporarily unavailable           |
| `PROJECTION_LAG`             | Derived session state has not caught up          |
| `RATE_LIMITED`               | Request rate exceeded policy                     |
| `INTERNAL`                   | Unexpected server failure                        |

Error responses include a safe request identifier. Raw trace excerpts and stack traces must not cross the production API boundary.

## Documentation

| Document                                        | Purpose                                                    |
| ----------------------------------------------- | ---------------------------------------------------------- |
| [PRD](./docs/foundation/PRD.md)                 | Personas, scope, requirements, non-goals, release criteria |
| [ADR](./docs/foundation/ADR.md)                 | Architecture and technology decisions with tradeoffs       |
| [TDD](./docs/foundation/TDD.md)                 | Components, event model, APIs, storage, plugins, security  |
| [Architecture](./ARCHITECTURE.md)               | Architecture entry point                                   |
| [Roadmap](./ROADMAP.md)                         | Release milestones                                         |
| [Supported providers](./SUPPORTED_PROVIDERS.md) | Integration status                                         |
| [Security](./SECURITY.md)                       | Security policy and vulnerability reporting                |
| [Contributing](./CONTRIBUTING.md)               | Contribution workflow and quality expectations             |
| [Support](./SUPPORT.md)                         | Where to ask questions and report issues                   |
| [Changelog](./CHANGELOG.md)                     | Notable release changes                                    |
| [Publishing](./PUBLISHING.md)                   | npm bootstrap, trusted publishing, and release process     |

## Design principles

- **Framework neutral.** Canonical semantics come before provider convenience.
- **Evidence preserving.** Raw accepted events are immutable.
- **Local first.** The first useful trace should require minimal infrastructure.
- **Safe by default.** Minimize and redact before persistence.
- **Transparent provenance.** Reported and estimated values are never conflated.
- **Progressive disclosure.** Overview first; raw payload on demand.
- **Public contracts.** Plugins and SDKs never depend on internal source paths.
- **Measured performance.** Optimize from profiles and explicit budgets.
- **Honest replay.** Simulation and reproducibility limitations remain visible.

## Contributing

Contributions are welcome, especially:

- canonical event fixtures from real frameworks;
- provider and framework adapters;
- redaction rules with adversarial tests;
- storage adapter contract tests;
- timeline accessibility and performance improvements;
- documentation and integration examples.

Before opening a pull request:

1. read [CONTRIBUTING.md](./CONTRIBUTING.md);
2. discuss significant schema or plugin changes in an issue;
3. keep the dependency direction intact;
4. add tests for behavioral changes;
5. run `npm run check` and `npm run build`;
6. describe security, privacy, and compatibility impact.

All contributors must follow the [Code of Conduct](./CODE_OF_CONDUCT.md).

## Support

- Use [GitHub Issues](https://github.com/Lelianto/agentifai/issues) for reproducible bugs.
- Use [GitHub Discussions](https://github.com/Lelianto/agentifai/discussions) for questions and design proposals.
- Use private vulnerability reporting for security issues.

Never attach unredacted traces, credentials, proprietary prompts, or personal information to a public issue.

## FAQ

<details>
<summary><strong>Is AgentifAI an agent framework?</strong></summary>

No. AgentifAI observes agent frameworks and custom agent code. It does not orchestrate agent behavior.

</details>

<details>
<summary><strong>Does AgentifAI replace OpenTelemetry?</strong></summary>

No. AgentifAI preserves OpenTelemetry correlation and can map agent operations to OTel. Its canonical domain adds agent-specific semantics that generic spans do not fully express.

</details>

<details>
<summary><strong>Does AgentifAI capture chain-of-thought?</strong></summary>

No. Hidden model chain-of-thought is explicitly outside the product scope. AgentifAI records only provider-visible or developer-supplied data.

</details>

<details>
<summary><strong>Can I use AgentifAI without OpenAI?</strong></summary>

Yes. The recorder and event model are provider-neutral. OpenAI is simply the first reference adapter.

</details>

<details>
<summary><strong>Can I use PostgreSQL?</strong></summary>

Not yet in v0.1. Storage interfaces were designed so PostgreSQL can be added as a contract-tested adapter in v0.2.

</details>

<details>
<summary><strong>Is the live inspector backed by the local server?</strong></summary>

The repository contains the complete local ingestion and query server plus the inspector interface. The hosted preview demonstrates the inspector experience with representative trace data; run the local stack to ingest your own traces.

</details>

## Acknowledgements

AgentifAI is informed by the developer experience of browser DevTools, the interoperability goals of OpenTelemetry, and the operational clarity of modern observability platforms. It does not copy or depend on their visual identity.

## License

AgentifAI is available under the [MIT License](./LICENSE).

Copyright © 2026 AgentifAI contributors.

---

<div align="center">

If AgentifAI helps you understand your agents, consider starring the repository and sharing an integration fixture.

</div>

---

## 🚀 More TypeScript Projects

If you find this package useful, you may also like these open-source projects.

| Project | Description |
|---------|-------------|
| **💰 Monify** | Lightweight currency formatting library with multi-currency support. |
| **🤖 AgentifAI** | Vendor-neutral AI agent event model and debugging toolkit. |
| **⚡ Statelite** | Lightweight reactive state management for TypeScript. |
| **🗄️ Nano Cache** | Universal cache abstraction for memory, Redis, IndexedDB, and more. |
| **🔌 PlugnPlay** | Bootstrap cloud backends with minimal configuration. |
| **🎨 Sagara UI** | Utility-first CSS framework optimized for AI-assisted development. |

### Explore the ecosystem

- 💰 Monify → https://github.com/Lelianto/monify
- 🤖 AgentifAI → https://github.com/Lelianto/agentifai
- ⚡ Statelite → https://github.com/Lelianto/statelite
- 🗄️ Nano Cache → https://github.com/Lelianto/nano-cache
- 🔌 PlugnPlay → https://github.com/Lelianto/plugnplay
- 🎨 Sagara UI → https://github.com/Lelianto/sagaraui

⭐ If you enjoy this project, consider giving it a star. It helps others discover the ecosystem.
