# Contributing

Thank you for helping make agent observability portable.

1. Discuss large schema, storage, security, or plugin-API changes in an issue first.
2. Keep dependencies pointing inward: infrastructure and presentation → application → domain.
3. Never import another package through a private source path.
4. Add canonical fixtures for new event semantics and compatibility tests for plugins.
5. Run `npm run check` and `npm run build`.
6. Add a changeset when a public package contract changes.

Pull requests should explain the user problem, design tradeoffs, test evidence, security/privacy impact, and compatibility impact. Keep unrelated refactors separate.
