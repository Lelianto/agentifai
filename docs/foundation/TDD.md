# AgentifAI Technical Design Document

**Status:** Draft for architecture review
**Target:** v0.1 foundation
**Last updated:** 2026-07-25
**Depends on:** [PRD](./PRD.md), [ADR-0001](./ADR.md)

## 1. Overview

This document specifies the v0.1 architecture for recording and inspecting AI-agent sessions. It defines components, data flow, canonical events, APIs, persistence boundaries, plugin contracts, security controls, and delivery slices.

The design favors a local-first modular monolith. Package boundaries and ports prepare for later distributed deployment, but v0.1 does not imitate a microservice architecture.

## 2. System context

```mermaid
flowchart LR
    Agent["Instrumented agent application"]
    SDK["AgentifAI SDK + adapter"]
    Server["AgentifAI server"]
    DB[("SQLite")]
    UI["Web inspector"]
    OTel["OpenTelemetry collector"]

    Agent --> SDK
    SDK -->|"batched HTTP events"| Server
    Server --> DB
    Server -->|"WebSocket deltas"| UI
    UI -->|"REST queries"| Server
    SDK -. "trace correlation" .-> OTel
    Server -. "optional OTLP export" .-> OTel
```

### Trust boundaries

1. The agent process may contain secrets; SDK redaction occurs before transport.
2. The server treats every event and imported trace as untrusted.
3. The browser never receives fields it is unauthorized to query.
4. Plugin packages are code dependencies chosen by the host developer, not remotely executed server extensions.

## 3. Component model

```mermaid
flowchart TB
    subgraph Producer["Agent process"]
      Adapter["Framework/provider adapter"]
      Recorder["Recorder"]
      Redactor1["Client redactor"]
      Buffer["Bounded batch buffer"]
      Adapter --> Recorder --> Redactor1 --> Buffer
    end

    subgraph API["Server presentation"]
      Ingest["Ingest controller"]
      Query["Query controller"]
      Live["WebSocket gateway"]
    end

    subgraph App["Application"]
      Accept["AcceptEvents"]
      GetSessions["QuerySessions"]
      GetTimeline["GetTimeline"]
      Export["ExportSession"]
      Project["ProjectEvents"]
    end

    subgraph Infra["Infrastructure"]
      Redactor2["Server policy redactor"]
      EventStore["Event store"]
      Projections["Projection stores"]
      Jobs["Durable projection queue"]
      Broadcaster["Live broadcaster"]
    end

    Buffer --> Ingest --> Accept --> Redactor2 --> EventStore
    EventStore --> Jobs --> Project --> Projections
    Project --> Broadcaster --> Live
    Query --> GetSessions --> Projections
    Query --> GetTimeline --> Projections
    Query --> Export --> EventStore
```

### Responsibilities

| Component     | Owns                                             | Must not own              |
| ------------- | ------------------------------------------------ | ------------------------- |
| Recorder      | lifecycle API, IDs, batching, retry, diagnostics | pricing, database, UI     |
| Adapter       | source-to-canonical mapping                      | transport and persistence |
| Domain        | event types, invariants, value objects           | framework SDK imports     |
| Application   | use-case orchestration and ports                 | SQL, HTTP, React          |
| Event store   | durable immutable envelopes                      | domain policy             |
| Projector     | summaries, span tree, aggregates                 | event acceptance          |
| API contract  | versioned wire schemas                           | storage records           |
| Web inspector | queries, navigation, rendering                   | direct database access    |

## 4. Canonical event model

### Envelope

```ts
type AgentEvent<TType extends EventType, TPayload> = {
  schemaVersion: "1.0";
  eventId: string; // UUIDv7
  sessionId: string; // UUIDv7
  traceId: string; // 32 lowercase hex characters
  spanId?: string; // 16 lowercase hex characters
  parentSpanId?: string;
  producer: {
    id: string; // SDK or plugin ID
    version: string;
    instanceId: string;
    sequence: number; // monotonic within instance
  };
  type: TType;
  occurredAt: string; // RFC 3339, nanosecond input accepted
  observedAt: string; // assigned by ingest when absent/untrusted
  attributes: Record<string, AttributeValue>;
  payload: TPayload;
  extensions?: Record<string, unknown>; // reverse-domain or plugin namespace
};
```

`AttributeValue` is JSON-safe and bounded: string, finite number, boolean, null, or arrays of primitives. Deep structured data belongs in typed payloads or namespaced extensions.

### Event types

| Family  | Events                                        | Purpose                                             |
| ------- | --------------------------------------------- | --------------------------------------------------- |
| Session | `session.started`, `session.ended`            | top-level execution lifecycle                       |
| Span    | `span.started`, `span.ended`                  | generic nested operation                            |
| Prompt  | `prompt.rendered`                             | roles, template/version, variables, redaction state |
| Model   | `model.started`, `model.chunk`, `model.ended` | request lifecycle, output, finish reason, usage     |
| Tool    | `tool.started`, `tool.ended`                  | input/output, retries, side-effect policy           |
| Memory  | `memory.retrieved`, `memory.injected`         | sources, scores, selected content                   |
| Error   | `error.recorded`                              | typed failure linked to span/session                |
| Metric  | `metric.recorded`                             | measured counters/gauges not derivable from events  |
| Log     | `log.recorded`                                | structured diagnostic record                        |

Streaming chunks are optional and subject to capture policy. The default projection stores aggregate text while raw chunks can have shorter retention.

### Shared span payload

```ts
type SpanDescriptor = {
  name: string;
  kind: "agent" | "model" | "tool" | "memory" | "workflow" | "internal";
  status?: "unset" | "ok" | "error" | "cancelled";
};
```

Durations are derived from monotonic timestamps when SDK start/end occur in one process. Wall-clock timestamps support cross-process display. Negative or implausible durations are flagged, not silently corrected.

### Model usage and cost

```ts
type TokenUsage = {
  input?: number;
  cachedInput?: number;
  output?: number;
  reasoning?: number;
  total?: number;
  source: "provider" | "estimated";
};

type Cost = {
  amount: string; // decimal string, never binary float
  currency: "USD";
  source: "provider" | "estimated";
  pricingVersion?: string;
};
```

### Content blocks

Prompts and outputs use typed blocks rather than a single string:

```ts
type ContentBlock =
  | { type: "text"; text: string }
  | { type: "image_ref"; mediaType: string; uri?: string; hash?: string }
  | { type: "json"; value: unknown }
  | { type: "tool_call"; callId: string; name: string; arguments: unknown }
  | { type: "tool_result"; callId: string; value: unknown; isError?: boolean }
  | { type: "redacted"; reason: RedactionReason };
```

Binary payloads are not embedded. v0.1 stores metadata/hashes only; blob storage is a later port.

## 5. Session state machine

```mermaid
stateDiagram-v2
    [*] --> Pending: first event is not session.started
    [*] --> Running: session.started
    Pending --> Running: session.started
    Pending --> Incomplete: inactivity timeout
    Running --> Completed: session.ended(ok)
    Running --> Failed: session.ended(error)
    Running --> Cancelled: session.ended(cancelled)
    Running --> Incomplete: inactivity timeout
    Completed --> Completed: late event accepted and flagged
    Failed --> Failed: late event accepted and flagged
    Cancelled --> Cancelled: late event accepted and flagged
```

Events may arrive before `session.started`; the server creates a pending session projection. Terminal sessions remain immutable in status except through explicit repair tooling. Late events are retained and marked.

## 6. Ingestion protocol

### Endpoint

`POST /api/v1/events:batch`

Request:

```json
{
  "batchId": "019...",
  "sentAt": "2026-07-25T10:00:00Z",
  "events": []
}
```

Response:

```json
{
  "batchId": "019...",
  "accepted": ["event-id"],
  "duplicates": [],
  "rejected": [
    {
      "eventId": "event-id",
      "code": "PAYLOAD_TOO_LARGE",
      "path": "payload.input"
    }
  ]
}
```

Partial acceptance is intentional: one malformed event must not discard valid peers. The maximum batch count and byte size are configurable with conservative defaults. HTTP `413` is used when the envelope itself cannot be processed.

### Delivery semantics

- At least once from SDK to server.
- Idempotent acceptance by event ID.
- Exponential backoff with jitter and maximum elapsed retry time.
- Bounded in-memory queue; overflow strategy is configurable (`drop_oldest`, `drop_newest`, `block`) and defaults to `drop_oldest` in non-blocking mode.
- Optional disk spool is deferred but the transport interface leaves room for it.
- SDK diagnostics report dropped batches without recursively recording themselves.

### Authentication

v0.1 loopback mode may run without authentication. Any non-loopback binding requires a configured bearer token. Team authentication and authorization arrive with workspace support.

## 7. Query and live APIs

### REST

| Method | Path                                     | Purpose                                |
| ------ | ---------------------------------------- | -------------------------------------- |
| `GET`  | `/api/v1/sessions`                       | cursor-paginated summaries and filters |
| `GET`  | `/api/v1/sessions/{id}`                  | session metadata and aggregates        |
| `GET`  | `/api/v1/sessions/{id}/timeline`         | segmented flattened timeline           |
| `GET`  | `/api/v1/sessions/{id}/events/{eventId}` | sanitized typed detail                 |
| `GET`  | `/api/v1/sessions/{id}/export`           | canonical JSON stream                  |
| `POST` | `/api/v1/events:batch`                   | ingest events                          |
| `GET`  | `/health/live`                           | process liveness                       |
| `GET`  | `/health/ready`                          | storage/migration readiness            |

Cursor pagination uses stable `(occurredAt, eventId)` or `(startedAt, sessionId)` tuples, never offsets for large collections.

### WebSocket

`GET /api/v1/live`

Client messages:

- `subscribe.session`
- `unsubscribe.session`
- `ping`

Server messages:

- `session.updated`
- `timeline.appended`
- `projection.lag`
- `error`
- `pong`

Messages include `apiVersion`, monotonically increasing subscription revision, and session ID. The client refetches when it detects a revision gap.

## 8. Persistence

### Core SQLite tables

```text
events
  event_id PK
  session_id
  schema_version
  type
  occurred_at
  observed_at
  producer_id
  producer_instance_id
  producer_sequence
  trace_id
  span_id
  parent_span_id
  envelope_json
  payload_bytes

sessions
  session_id PK
  trace_id
  agent_name
  status
  started_at
  ended_at
  duration_ns
  event_count
  error_count
  input_tokens
  output_tokens
  estimated_cost_microusd
  last_projected_event_id
  projection_revision

timeline_items
  session_id
  item_id
  parent_item_id
  kind
  name
  status
  start_ns
  end_ns
  depth
  source_event_id

projection_jobs
  job_id PK
  session_id
  after_event_id
  status
  attempts
  available_at

redaction_audit
  event_id
  path
  rule_id
  action
```

Indexes cover session/time ordering, trace lookup, type filtering, status, provider/agent summary fields, and pending jobs. Raw JSON is not the primary filter path.

SQLite uses WAL, foreign keys, busy timeout, and explicit transactions. Migration state is checked before readiness succeeds.

### Projection consistency

Queries return `projectionRevision` and `projectedThrough`. The UI can show “processing” when accepted event count exceeds projected event count. Strong read-after-write consistency is not promised for derived summaries.

## 9. Plugin API

### Manifest

```ts
type PluginManifest = {
  id: string; // e.g. "@agentifai-oss/openai"
  version: string;
  pluginApi: ">=0.1 <0.2";
  kind: Array<"provider" | "framework" | "transport">;
  capabilities: PluginCapability[];
  source?: { name: string; versions: string };
  configSchema?: JSONSchema;
};
```

### Adapter contract

```ts
interface AgentifAIPlugin<TConfig = unknown> {
  readonly manifest: PluginManifest;
  create(context: PluginContext, config: TConfig): PluginInstance;
}

interface PluginContext {
  recorder: Recorder;
  clock: Clock;
  ids: IdGenerator;
  redact(value: unknown, hints?: RedactionHints): RedactedValue;
  diagnostics: Diagnostics;
}

interface PluginInstance {
  start(): void | Promise<void>;
  stop(): void | Promise<void>;
}
```

Adapters subscribe to supported framework hooks, then call the public recorder. They do not construct wire envelopes manually. This lets the recorder consistently apply IDs, lifecycle validation, redaction, and batching.

### Extension rules

- Extension keys use a reverse-DNS or npm-package namespace.
- Extensions must be JSON-serializable and pass size/depth limits.
- Canonical fields win on conflicts.
- An adapter must not put a broadly reusable concept in an extension merely to avoid proposing a schema addition.

### Compatibility test kit

Every plugin fixture verifies:

1. manifest and configuration schema;
2. session/span lifecycle balance;
3. stable tool-call correlation;
4. streaming aggregation;
5. provider error and cancellation mapping;
6. token/cost provenance;
7. redaction of seeded secrets;
8. behavior when the recorder is unavailable;
9. no dependency on private package paths.

## 10. Recorder API

Illustrative TypeScript API:

```ts
const agentifai = createAgentifAI({
  endpoint: "http://127.0.0.1:4319",
  serviceName: "support-agent",
  capture: { prompts: true, outputs: true },
});

await agentifai.session(
  { name: "answer-ticket", attributes: { ticketId: "hashed:..." } },
  async (session) => {
    const memories = await session.memory("retrieve-policy", async () =>
      retrieve(),
    );
    return session.model("draft-answer", async (span) => {
      span.setModel({ provider: "openai", name: "..." });
      return generate(memories);
    });
  },
);
```

Lower-level methods (`startSession`, `startSpan`, `recordPrompt`, `recordTool`, `recordMemory`) support integrations where callback wrappers are unsuitable. Async context propagation correlates nested operations; explicit context is always available for runtimes where async-local storage is unreliable.

## 11. Redaction pipeline

```mermaid
flowchart LR
    Input["Captured value"]
    Classify["Classify field/path/content"]
    Policy{"Capture policy"}
    Remove["Remove"]
    Mask["Mask/tokenize"]
    Limit["Depth/size limit"]
    Persist["Persist sanitized value + audit metadata"]

    Input --> Classify --> Policy
    Policy -->|deny| Remove --> Persist
    Policy -->|mask/hash| Mask --> Limit --> Persist
    Policy -->|allow| Limit --> Persist
```

Policy order:

1. hard-denied credential patterns;
2. explicit deployment deny rules;
3. explicit allow/mask rules;
4. built-in sensitive-name/content classifiers;
5. payload depth, item-count, and byte limits.

Redaction metadata contains the rule and action, never the original. Regex processing has time/size guards to reduce denial-of-service risk.

## 12. Timeline projection

The projector joins start/end lifecycle events by span or call ID and emits flattened rows:

```ts
type TimelineItem = {
  id: string;
  parentId?: string;
  depth: number;
  kind: SpanDescriptor["kind"];
  name: string;
  status: "running" | "ok" | "error" | "cancelled" | "incomplete";
  startNs: string;
  durationNs?: string;
  selfDurationNs?: string;
  eventId: string;
  hasChildren: boolean;
  badges: Array<"retry" | "redacted" | "late" | "estimated-cost">;
};
```

Self duration subtracts the union of direct child intervals to avoid double counting overlaps. Critical-path analysis is deferred until cross-span dependency semantics are available.

The API returns a time window and hierarchy cursor. The client maps nanoseconds to pixels, virtualizes vertical rows, and renders only visible bars. Zoom state is local UI state.

## 13. OpenTelemetry mapping

| AgentifAI                           | OpenTelemetry                     |
| ----------------------------------- | --------------------------------- |
| session trace ID                    | trace ID                          |
| span lifecycle                      | span                              |
| prompt/model/tool/memory attributes | span attributes and events        |
| log event                           | log record                        |
| token and cost measurements         | metrics and span attributes       |
| namespaced extension                | `agentifai.extension.*` when safe |

Prompt and output content export is off by default because OTel backends may have different retention/access controls. Correlation IDs and non-content metadata export by default.

## 14. Error model

Public errors use stable codes:

- `INVALID_SCHEMA`
- `UNSUPPORTED_SCHEMA_VERSION`
- `PAYLOAD_TOO_LARGE`
- `UNAUTHORIZED`
- `SESSION_NOT_FOUND`
- `EVENT_NOT_FOUND`
- `STORAGE_UNAVAILABLE`
- `PROJECTION_LAG`
- `RATE_LIMITED`
- `INTERNAL`

Responses include a request ID and safe details. Stack traces and raw payload excerpts never cross the production API boundary.

## 15. Observability of AgentifAI

AgentifAI instruments itself without sending captured customer content:

- ingest requests, accepted/rejected/duplicate counts;
- queue depth and oldest job age;
- projection duration and failures;
- SQLite busy/transaction duration;
- WebSocket connection and dropped-delta counts;
- query latency and response size;
- SDK buffer depth, retries, and dropped event count.

Self-telemetry uses a distinct service name and protects against recursive instrumentation.

## 16. Testing strategy

### Unit

- domain invariants and state transitions;
- redaction and truncation rules;
- cost arithmetic and pricing provenance;
- lifecycle joins and duration calculations;
- adapter mappings.

### Contract

- SDK payload against API schemas;
- every storage adapter against shared behavior;
- plugins against compatibility fixtures;
- canonical-to-OTel mapping and round-trip where lossless.

### Integration

- batch idempotency, partial rejection, late/out-of-order events;
- crash/restart during projection;
- SQLite contention and migration;
- WebSocket revision-gap recovery;
- export validation and import fixture compatibility.

### End-to-end

- record a reference run, open live timeline, inspect tool error, export JSON;
- keyboard-only navigation and screen-reader labels;
- 10,000-event timeline performance budget;
- seeded secrets absent from DB, API responses, logs, and exports.

## 17. Delivery plan

### Slice 0: contract proof

- Domain schemas and fixture corpus.
- ADR review and threat-model workshop.
- Storage and timeline performance spikes.
- OpenTelemetry mapping proof.

Exit: event model handles reference scenarios and performance assumptions are measured.

### Slice 1: recording path

- TypeScript recorder, redaction, batch transport.
- Fastify ingest endpoint.
- SQLite event store and migration runner.
- Reference manual-instrumentation example.

Exit: sanitized canonical sessions persist and export successfully.

### Slice 2: projections and live updates

- Durable projection jobs and session/timeline projections.
- Query API and native WebSocket delta protocol.
- Projection recovery tests.

Exit: live and historical APIs remain correct through restart and duplicate delivery.

### Slice 3: inspector

- Session list, filters, timeline/waterfall, typed details.
- Virtualization, keyboard navigation, loading/error/lag states.
- Performance and accessibility gates.

Exit: primary investigation journey passes E2E acceptance criteria.

### Slice 4: ecosystem readiness

- OpenAI reference plugin.
- Plugin manifest, API docs, and compatibility kit.
- OpenTelemetry bridge.
- Quick start, security guide, and release automation.

Exit: an external-shaped adapter uses public APIs only and v0.1 release criteria pass.

## 18. Architecture review checklist

Before implementation:

- [ ] PRD scope and non-goals are accepted.
- [ ] Canonical fixtures cover all required v0.1 event families.
- [ ] Hidden chain-of-thought is explicitly excluded in product copy and schemas.
- [ ] Redaction threat model is reviewed.
- [ ] SQLite and timeline spikes meet budgets or decisions are revised.
- [ ] Plugin contract can be implemented without internal imports.
- [ ] API, event, plugin, and storage versions are independently defined.

After each delivery slice:

- [ ] Dependency boundaries remain inward-facing.
- [ ] No application use case imports a database, HTTP, or framework SDK.
- [ ] Performance budgets are measured, not assumed.
- [ ] Security tests verify persisted and emitted artifacts.
- [ ] Deferred scope has not leaked into core abstractions without a concrete use case.

## 19. Open technical questions

1. Use JSON or MessagePack for later high-volume transport? Keep JSON in v0.1 and benchmark first.
2. Is SQLite FTS5 available in all supported binaries, or should full-text search wait for PostgreSQL?
3. Should raw streaming chunks be stored in the main event table or an optional short-retention store?
4. Which OpenTelemetry GenAI conventions are stable at implementation time, and where is a temporary namespace required?
5. Does the OpenAI reference plugin wrap the SDK, consume lifecycle hooks, or support both behind separate capabilities?
6. What is the smallest cross-framework representation of memory provenance that remains useful?
