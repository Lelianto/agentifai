# Architecture

The authoritative architecture documents are:

- [Product requirements](./docs/foundation/PRD.md)
- [ADR-0001](./docs/foundation/ADR.md)
- [Technical design](./docs/foundation/TDD.md)

The implementation is a local-first modular monolith. Public packages separate domain semantics, application use cases, recorder transport, storage, telemetry mapping, and plugin contracts. Storage and framework dependencies point inward through ports.
