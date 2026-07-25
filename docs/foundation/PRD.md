# AgentifAI Product Requirements Document

**Status:** Draft for review
**Target release:** v0.1
**Last updated:** 2026-07-25
**Owners:** Product and Engineering

## 1. Product summary

AgentifAI is an open-source observability and developer-tools platform for AI agents. It gives developers one place to record, inspect, search, compare, and replay agent executions across frameworks and model providers.

**Tagline:** OpenTelemetry & DevTools for AI Agents.

### Product thesis

Agent applications are distributed systems whose important state is often hidden inside prompts, model calls, retrieved memory, and tool invocations. Existing logs and APM traces expose infrastructure symptoms but not enough agent semantics. AgentifAI adds a vendor-neutral agent event model and a DevTools-style inspection experience without replacing general-purpose observability.

### Positioning

- **For local development:** a Chrome DevTools-like inspector for individual agent runs.
- **For teams:** searchable, comparable execution history with cost and latency analysis.
- **For the ecosystem:** an OpenTelemetry-compatible semantic layer and plugin API.

AgentifAI is not an agent framework, model gateway, evaluation marketplace, or production orchestration engine.

## 2. Problem

Developers cannot reliably answer:

- What sequence of prompts, model calls, memory retrievals, and tools produced an output?
- Where did latency and cost accumulate?
- Which prompt, model, memory item, or tool response caused a failure?
- Why was a tool called repeatedly?
- What changed between a working and failing execution?
- Can a run be reproduced safely without repeating destructive side effects?

Framework-specific tracing tools create fragmented workflows and lock-in. Generic tracing platforms lack agent-specific data models and inspection affordances.

## 3. Goals and success measures

### v0.1 goals

1. Instrument a supported TypeScript agent in under five minutes.
2. Capture a canonical, framework-neutral execution trace.
3. Inspect a run in a responsive timeline and detail panel.
4. Attribute latency, token use, and estimated cost to individual operations.
5. Redact known secrets before persistence.
6. Export a session as portable JSON.
7. Let third parties build adapters without depending on internal packages.

### Success measures

| Outcome                                  |                             v0.1 target |
| ---------------------------------------- | --------------------------------------: |
| Time to first local trace                |                             < 5 minutes |
| SDK overhead, excluding transport        |            p95 < 5 ms per emitted event |
| Event ingestion on developer hardware    |                sustained 1,000 events/s |
| Timeline load for a 10,000-event session |                 interactive < 2 seconds |
| Canonical schema compatibility           |                      100% fixtures pass |
| Secret redaction                         | 100% seeded credential fixtures removed |
| Core package test coverage               |                   ≥ 80% branch coverage |
| Accessibility                            |       WCAG 2.2 AA for primary workflows |

These are engineering acceptance targets, not public service-level agreements.

## 4. Users

### Primary personas

**Agent developer**
Builds with OpenAI Agents SDK, LangGraph, CrewAI, Mastra, AutoGen, or custom code. Needs fast local debugging and a clear explanation of a run.

**Platform engineer**
Operates multiple agent services. Needs a stable telemetry contract, redaction, storage control, and OpenTelemetry integration.

**AI engineer/evaluator**
Compares prompts and models. Needs reproducible inputs, diffs, cost and latency metrics, and exported datasets.

**Framework/plugin maintainer**
Needs a documented adapter API, compatibility tests, versioning rules, and a low maintenance burden.

### Secondary personas

- Engineering managers tracking reliability and spend.
- Security engineers auditing captured data.
- OSS contributors extending providers, storage, and views.

## 5. Core jobs to be done

1. “When an agent fails, show me the exact execution path and relevant state so I can identify the cause.”
2. “When a run is slow or expensive, show which operations dominate latency, tokens, and cost.”
3. “When behavior changes, compare two runs and explain the differences.”
4. “When evaluating alternatives, rerun equivalent inputs safely and compare results.”
5. “When adopting a new framework, keep the same observability workflow.”

## 6. Scope

### v0.1: local-first recorder and inspector

- TypeScript SDK.
- Stable canonical event envelope and session model.
- Manual instrumentation API: session, span, prompt, model, tool, memory, error, metric.
- Initial OpenAI adapter as the reference plugin.
- Batched HTTP ingestion and live updates.
- Fastify API with SQLite storage.
- Session list, filtering, timeline/waterfall, event detail inspector.
- Prompt, tool, memory, error, tokens, latency, and estimated-cost details.
- Configurable secret and PII redaction.
- JSON export.
- OpenTelemetry trace correlation and OTLP export bridge.
- Local single-user deployment via one documented command.
- Plugin SDK, manifest format, fixtures, and compatibility test kit.

### v0.2: investigation workflows

- Python SDK.
- PostgreSQL adapter.
- Run-to-run diff.
- Search across prompts, agents, tools, tags, provider, date, and errors.
- Replay in simulation mode with explicit side-effect controls.
- OpenRouter and Ollama provider plugins.
- LangGraph and MCP framework plugins.
- CSV and Markdown exports.

### v0.5: team and evaluation workflows

- Team workspaces and role-based access.
- Model comparison and benchmarks.
- Prompt versions and quality metrics.
- Cost dashboards.
- Retention policies and encrypted sensitive fields.
- Redis-backed streaming/fan-out for multi-instance deployments.
- CrewAI, Mastra, and AutoGen plugins.

### v1.0: stable platform

- Stable v1 event and plugin contracts.
- Production deployment guidance and migration tooling.
- ClickHouse storage adapter for high-volume traces.
- Extensible inspector views.
- Knowledge graph and dependency exploration.
- Enterprise-friendly audit controls without closing the core.

## 7. Explicit non-goals

For v0.1, AgentifAI will not:

- Capture or reveal hidden model chain-of-thought. Provider-returned summaries and explicitly supplied reasoning fields may be recorded; private reasoning is never inferred or requested.
- Guarantee deterministic reproduction of stochastic models or external systems.
- Execute arbitrary third-party plugin code inside the server process.
- Provide production multi-tenancy, billing, SSO, or hosted SaaS.
- Store provider API keys or proxy model traffic.
- Replace OpenTelemetry collectors, model gateways, agent frameworks, or evaluation libraries.
- Support every listed framework at launch.
- Ship desktop, web, docs, and playground applications simultaneously. The first UI is a local web app; a desktop shell is deferred.
- Offer PDF/HTML export, knowledge graphs, or a marketplace in v0.1.

## 8. Functional requirements

### Recording

- A session has a stable ID, trace ID, agent identity, environment, timestamps, tags, and schema version.
- Events are ordered by monotonic sequence within a producer and retain wall-clock timestamps.
- Nested operations use trace/span relationships.
- The SDK batches, retries with bounded backoff, and never blocks the host application indefinitely.
- Transport failures are observable through SDK diagnostics and configurable callbacks.
- Sensitive values are redacted at the SDK boundary and again at ingestion.

### Inspection

- Users can list sessions and filter by time, status, agent, provider, tags, and errors.
- The timeline presents nested spans and a waterfall with duration and status.
- Selecting an item shows typed details for prompt, model, tool, memory, and error events.
- Large sessions use incremental loading and virtualized rendering.
- Live sessions update without a full page reload.

### Cost and usage

- Token usage records provider-reported input, cached-input, output, and reasoning tokens when available.
- Cost is marked as `reported`, `estimated`, or `unknown`.
- Pricing tables are versioned by provider/model/effective date.
- Raw usage remains available when price information is missing.

### Export and interoperability

- JSON export uses the canonical schema and includes its version.
- OpenTelemetry trace/span IDs are preserved when supplied.
- AgentifAI-specific attributes follow a documented semantic convention.

### Plugins

- Plugins declare ID, version, API compatibility, capabilities, and configuration schema.
- Provider/framework adapters map source events to the canonical model.
- Compatibility fixtures validate mapping, redaction, lifecycle order, and error behavior.
- Unknown plugin event extensions are namespaced and preserved during export.

## 9. Replay safety requirements

Replay begins in v0.2 and must be designed into v0.1 data capture.

- Default mode is **simulation**: recorded tool outputs are reused and external side effects are not repeated.
- Live tool execution requires per-tool capability declarations and explicit user confirmation.
- Secrets are resolved at replay time and never recovered from traces.
- Every replay creates a new session linked to its source and records changed inputs.
- Step backward restores captured state in the replay engine; it does not reverse real-world side effects.
- Non-determinism, missing state, and unsupported operations are visibly reported.

## 10. Security and privacy

- Denylist common credential formats and sensitive header names by default.
- Support allowlist-based capture for high-security environments.
- Apply size limits and depth limits to all payloads.
- Treat plugin payloads and imported traces as untrusted input.
- Never render trace content as executable HTML.
- Provide field-level redaction metadata so the UI can explain omissions.
- Default local server binds to loopback.
- Document threat model, responsible disclosure, retention, and deletion behavior before v0.1.

## 11. User experience principles

- Dark-first, information-dense, keyboard-friendly, and accessible.
- Progressive disclosure: overview first, raw payload on demand.
- Use consistent status, duration, token, and cost language across views.
- Never imply certainty when cost is estimated or replay is incomplete.
- Preserve user context while navigating between list, timeline, and inspector.
- Avoid animation that reduces scanability; honor reduced-motion preferences.

## 12. Primary v0.1 flows

### First trace

1. Developer starts the local AgentifAI server.
2. Developer installs the TypeScript SDK and adds an endpoint.
3. Developer wraps an agent run or enables the OpenAI adapter.
4. A link to the recorded session is emitted in development diagnostics.
5. The live timeline opens and updates as the run progresses.

### Failure investigation

1. Developer filters sessions by error.
2. Developer opens a failed session and sees the failing span highlighted.
3. The inspector shows sanitized inputs, output, retries, timing, and upstream context.
4. Developer exports JSON or links a trace ID to existing telemetry.

## 13. Release acceptance criteria

v0.1 is releasable when:

- A reference example records a multi-step OpenAI agent run with model, tool, and memory events.
- The server survives malformed, duplicated, late, and out-of-order events without corrupting other sessions.
- Timeline and inspector meet the stated performance and accessibility targets.
- Exported sessions round-trip through schema validation.
- Redaction and payload-limit security tests pass.
- Plugin compatibility tests run in CI.
- Installation, quick start, architecture, security, plugin, and API documentation are complete.
- SQLite migrations and schema-version upgrade behavior are tested.

## 14. Risks and mitigations

| Risk                                         | Mitigation                                                                 |
| -------------------------------------------- | -------------------------------------------------------------------------- |
| Scope expands across every framework and UI  | Ship one reference adapter and one excellent investigation workflow first  |
| Sensitive prompt data is captured            | Dual-boundary redaction, allowlist mode, local-first defaults              |
| Schema becomes provider-specific             | Canonical core plus namespaced extensions and compatibility fixtures       |
| “Replay” promises impossible determinism     | Simulation-first semantics and explicit reproducibility status             |
| Cost data becomes stale                      | Versioned pricing metadata and transparent provenance                      |
| High-cardinality traces overwhelm storage/UI | Limits, chunking, indexed summaries, virtualized views                     |
| Plugin supply-chain compromise               | Data-only adapters in v0.1; isolated workers and signed distribution later |

## 15. Open product questions

1. Should prompt content capture default to on for local development and off in production?
2. Which fields qualify for encrypted-at-rest storage versus mandatory redaction?
3. Should the v0.1 OpenAI adapter target the Responses API only or also the Agents SDK lifecycle?
4. What is the minimum useful memory semantic model shared across frameworks?
5. Which quality metrics belong in core versus external evaluator plugins?
