# AgentifAI Architecture Decision Record

**ADR:** 0001
**Title:** Foundational architecture for a local-first agent observability platform
**Status:** Proposed
**Date:** 2026-07-25
**Decision owners:** Core maintainers

## Context

AgentifAI must ingest heterogeneous AI-agent activity, normalize it without erasing provider detail, serve live and historical inspection workflows, interoperate with OpenTelemetry, and evolve through third-party plugins. The first release also needs to remain installable by one developer without operating a distributed platform.

The requested technology set is broad. Adopting all components immediately would create accidental complexity before event semantics and extension boundaries are stable. This ADR selects a smaller v0.1 foundation and documents when deferred technologies become justified.

## Decision drivers

1. Stable, vendor-neutral telemetry contract.
2. Excellent local developer experience.
3. Strict package boundaries and testability.
4. Safe handling of sensitive and untrusted trace data.
5. Efficient ingestion and rendering of large sessions.
6. OpenTelemetry interoperability without making OTLP the product domain model.
7. A credible path from SQLite/local use to PostgreSQL/team use.
8. Independent versioning of SDKs, plugins, API, and stored schemas.

## Decisions

### 1. Use an append-only canonical event log with derived projections

The source of truth is an immutable sequence of versioned `AgentEvent` envelopes. Session summaries, span trees, cost totals, and search documents are projections that can be rebuilt.

Why:

- Agent telemetry arrives incrementally and may be late or out of order.
- Append-only data preserves evidence for debugging.
- New projections can be added without rewriting SDK payloads.
- Replay and diff require the original sequence and inputs.

Events are idempotent by `(sessionId, eventId)`. Ordering uses producer sequence plus timestamp; the server never silently rewrites producer history.

Alternatives rejected:

- **Mutable session document:** simple initially, but causes write contention, weak auditability, and expensive large-document updates.
- **OpenTelemetry spans as the only schema:** strong transport ecosystem, but insufficiently expressive for prompt roles, memory retrieval, tool side effects, replay state, and cost provenance.

### 2. Keep the domain model independent from OpenTelemetry

AgentifAI defines a canonical semantic model and maps it bidirectionally to OpenTelemetry where semantics overlap. Trace ID, span ID, parent span ID, status, timestamps, events, and resource attributes remain compatible.

Agent-specific attributes use a documented `agentifai.*` namespace until relevant industry semantic conventions stabilize. Raw provider fields live in namespaced extensions.

Consequence: an OTLP exporter/receiver is an infrastructure adapter, not the core domain.

### 3. Build a TypeScript monorepo with enforced layered boundaries

Use `pnpm` workspaces and Turborepo. TypeScript strict mode is mandatory.

```text
apps/
  web/                 # Next.js local inspector
  server/              # Fastify ingestion/query service
  docs/                # documentation site, added after core docs stabilize
  playground/          # manual integration scenarios
packages/
  domain/              # entities, value objects, schemas, domain errors
  application/         # use cases and ports
  api-contract/        # versioned HTTP/WS request and response schemas
  sdk-typescript/      # public recording SDK
  plugin-api/          # public adapter interfaces and test kit
  telemetry/           # OTel mapping and semantic conventions
  storage/             # storage ports and shared migration contracts
  storage-sqlite/      # SQLite adapter
  recorder/            # batching, buffering, redaction
  ui/                  # reusable accessible UI primitives
  timeline/            # timeline projection and presentation components
  inspector/           # typed inspector components
plugins/
  openai/              # reference provider/framework adapter
examples/
  openai-basic/
tooling/
  eslint-config/
  typescript-config/
  test-config/
docs/
  foundation/
  decisions/
```

Dependencies point inward:

```text
presentation/infrastructure -> application -> domain
```

Public package entry points prevent imports from internal paths. Boundary checks run in CI.

Alternatives rejected:

- **Feature folders duplicated inside every app:** encourages domain duplication.
- **One `core` package:** becomes a God package and obscures dependency direction.
- **Separate repositories:** adds release coordination before package contracts stabilize.

### 4. Use Fastify for the server and Next.js for the web inspector

Fastify provides a small, schema-oriented ingestion service with predictable performance. Next.js provides routing, server-rendered shell/metadata, and a mature React 19 environment. They run as separate processes/packages; the web app does not own ingestion.

The API is REST for commands/queries and WebSocket for live session updates. Socket.IO is deferred: standard WebSocket is enough for v0.1 and avoids a protocol-specific client dependency. Socket.IO can be introduced if reconnection, fallback transport, and rooms materially reduce implementation risk.

Zod defines public contracts, and OpenAPI is generated from the same registered schemas. TanStack Query owns server state. Zustand is permitted only for ephemeral local UI state such as selection and panel layout.

### 5. Use SQLite first behind a storage port; add PostgreSQL second

SQLite in WAL mode provides a zero-configuration local experience. Prisma is not used in the hot ingestion path because provider-specific bulk insert/upsert behavior and migration control matter. The storage adapter uses a narrow query-builder/driver layer and explicit SQL migrations.

The application layer depends on:

- `EventStore`
- `SessionRepository`
- `ProjectionStore`
- `SearchRepository`
- `UnitOfWork`

PostgreSQL must pass the same adapter contract tests before v0.2 release. Redis is deferred until multi-instance streaming or workload buffering is required. ClickHouse and DuckDB remain future analytical adapters.

Alternatives rejected:

- **Prisma as the storage abstraction:** its generated client leaks database concerns and does not replace an application port.
- **PostgreSQL only:** creates unnecessary local setup friction.
- **Event broker in v0.1:** adds operations and delivery semantics before load requires it.

### 6. Separate ingest acceptance from projection

The ingestion transaction validates, redacts, deduplicates, and appends events. Projection updates occur through an in-process durable work queue backed by SQLite in v0.1. Session updates are broadcast only after accepted persistence.

This preserves low ingestion latency and lets failed projections retry. Projection checkpoints are persisted. Rebuilding a projection is an explicit maintenance operation.

### 7. Define plugins as data adapters, not arbitrary in-process extensions

The v0.1 plugin API maps framework/provider callbacks to canonical events and may contribute:

- capability metadata;
- configuration schemas;
- mapping functions;
- redaction hints;
- optional namespaced display metadata.

Server-side plugins do not execute arbitrary downloaded code. First-party plugins are normal signed/released workspace packages. Third-party UI panels and isolated runtime plugins are deferred until a sandbox and trust model are designed.

Compatibility is declared as a range of `pluginApiVersion`, not the AgentifAI application version.

### 8. Version four contracts independently

1. **Event schema:** `schemaVersion` in every envelope; additive changes within a major version.
2. **HTTP/WebSocket API:** `/api/v1`; generated clients follow API releases.
3. **Plugin API:** manifest compatibility range and test-kit version.
4. **Storage schema:** ordered migrations, never exposed as the public API.

Unknown fields are preserved by import/export but ignored safely by older projections. Destructive schema changes require a new major event version and an explicit migration path.

### 9. Redact twice and minimize by default

The SDK performs first-pass redaction before data leaves the application. Ingestion applies authoritative server policy before persistence. Redaction never logs the original value.

Defaults:

- redact authorization, cookie, API-key, token, and secret-shaped fields;
- truncate oversized strings and collections with metadata;
- store hashes only when correlation is explicitly useful;
- bind the local server to loopback;
- disable raw HTML rendering;
- expose capture controls by event class and attribute path.

Encryption at rest is an adapter/deployment concern and does not substitute for minimization.

### 10. Treat replay as a new execution with a side-effect policy

Replay is an application service over recorded events, not mutation of an existing session. v0.1 records sufficient provenance but does not expose replay execution.

Each tool declares replay behavior:

- `recorded`: reuse prior output;
- `safe`: may execute after user confirmation;
- `unsafe`: never execute automatically;
- `unknown`: treated as unsafe.

The default replay mode is simulation. A new session links to `sourceSessionId` and records all overrides.

### 11. Use lightweight view projections for performance

The API never sends the entire raw session by default. It exposes:

- session summaries;
- paginated/segmented timeline rows;
- event details on selection;
- aggregated cost and latency;
- live event deltas.

The web app uses list virtualization, incremental queries, memoized timeline layout, and Web Workers only after profiling proves the need. Rendering raw JSON is lazy and depth-limited.

### 12. Adopt a staged quality and release policy

- Vitest for units, contract fixtures, and storage adapter tests.
- Playwright for primary user journeys and accessibility smoke tests.
- Storybook is introduced when shared UI primitives exist, not before.
- Changesets controls independent package releases.
- Conventional Commits are recommended but release metadata comes from changesets.
- CI gates formatting, lint, type checking, unit/contract tests, build, and security scanning.

## Technology matrix

| Technology                           | v0.1 decision          | Rationale                                                    |
| ------------------------------------ | ---------------------- | ------------------------------------------------------------ |
| Next.js 16 / React 19                | Adopt                  | Inspector shell and ecosystem                                |
| Tailwind CSS / accessible primitives | Adopt                  | Fast, consistent, token-driven UI                            |
| Motion                               | Limited                | Micro-interactions only; respect reduced motion              |
| React Flow                           | Defer                  | Needed for knowledge graph, not core timeline                |
| TanStack Query                       | Adopt                  | Remote-state lifecycle and incremental queries               |
| Zustand                              | Limited                | Ephemeral UI state only                                      |
| Fastify                              | Adopt                  | High-throughput schema-oriented server                       |
| Prisma                               | Do not adopt initially | Explicit SQL and storage ports offer better hot-path control |
| SQLite                               | Adopt                  | Zero-config local-first deployment                           |
| PostgreSQL                           | v0.2                   | Team and production deployment                               |
| Redis                                | Defer                  | Add for multi-instance coordination when required            |
| OpenTelemetry                        | Adopt at boundary      | Interoperability and trace correlation                       |
| Socket.IO                            | Defer                  | Native WebSocket is sufficient initially                     |
| Vitest / Playwright                  | Adopt                  | Fast unit/contract and end-to-end validation                 |
| Storybook                            | Later in v0.1          | Valuable after reusable UI exists                            |

## Consequences

### Positive

- Local installation stays simple.
- Domain semantics can evolve independently of transports and databases.
- Reprocessing supports new UI and metrics without losing source evidence.
- Plugin authors have a small, testable contract.
- High-volume and team deployments have a migration path.

### Negative

- Explicit projections and ports require more code than direct ORM CRUD.
- Dual OpenTelemetry/canonical models need careful mapping tests.
- SQLite background projection requires crash-safe checkpoint logic.
- Separate server and web processes add development orchestration.

### Accepted constraints

- v0.1 supports one excellent adapter instead of superficial coverage.
- Desktop packaging, arbitrary plugin execution, and distributed scaling are postponed.
- “Reasoning” only means provider-visible or developer-supplied summaries, never hidden chain-of-thought.

## Validation plan

Before implementation proceeds beyond skeleton packages:

1. Validate event schemas against fixtures from OpenAI, one tool call, one memory retrieval, streaming tokens, retry, cancellation, and failure.
2. Prototype append/query performance with 1,000 sessions and a 100,000-event worst-case session.
3. Prove a canonical event round-trip through JSON and OpenTelemetry mapping.
4. Threat-model ingestion, imported traces, WebSocket subscriptions, and redaction.
5. Have one external plugin-shaped package compile and pass the compatibility kit without internal imports.

## Review triggers

Revisit this ADR when:

- SQLite cannot meet measured local workloads.
- multi-instance deployment becomes a committed release goal;
- an OpenTelemetry GenAI semantic convention covers the required domain without loss;
- plugin-contributed executable UI/server code is proposed;
- the first non-TypeScript SDK reveals an incompatible event or transport assumption.
