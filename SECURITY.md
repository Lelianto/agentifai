# Security Policy

## Reporting

Do not open public issues for suspected vulnerabilities or exposed trace data. Use GitHub private vulnerability reporting for this repository. Maintainers will acknowledge a complete report within five business days.

## Data handling

- AgentifAI never requires model-provider credentials.
- The SDK and server both apply redaction.
- Local mode binds to loopback by default.
- Prompt/output export to OpenTelemetry is disabled by default.
- Imported traces and plugin extensions are untrusted data.

Before production use, configure capture allowlists, authentication, retention, deletion, backups, and storage encryption appropriate to your threat model. Redaction reduces risk but cannot guarantee removal of every domain-specific secret or personal identifier.

Supported security fixes track the latest minor release until v1.0.
