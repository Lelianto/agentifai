"use client";

import { useMemo, useState } from "react";

type Session = {
  id: string;
  name: string;
  agent: string;
  status: "completed" | "failed" | "running";
  model: string;
  duration: string;
  tokens: string;
  cost: string;
  time: string;
};

type TimelineItem = {
  id: string;
  label: string;
  kind: "agent" | "prompt" | "model" | "memory" | "tool";
  start: number;
  width: number;
  duration: string;
  status: "ok" | "error";
  summary: string;
  input?: string;
  output?: string;
};

const sessions: Session[] = [
  {
    id: "run_8f4a",
    name: "Resolve enterprise refund",
    agent: "Support orchestrator",
    status: "completed",
    model: "gpt-5.4",
    duration: "4.82s",
    tokens: "8,241",
    cost: "$0.0471",
    time: "12s ago",
  },
  {
    id: "run_72c1",
    name: "Investigate payment failure",
    agent: "Billing analyst",
    status: "failed",
    model: "claude-sonnet-4.5",
    duration: "7.36s",
    tokens: "12,904",
    cost: "$0.0914",
    time: "3m ago",
  },
  {
    id: "run_4be9",
    name: "Enrich inbound lead",
    agent: "Revenue researcher",
    status: "completed",
    model: "gemini-2.5-pro",
    duration: "2.91s",
    tokens: "5,810",
    cost: "$0.0283",
    time: "8m ago",
  },
  {
    id: "run_0ca7",
    name: "Synthesize security review",
    agent: "Security copilot",
    status: "running",
    model: "gpt-5.4",
    duration: "1.38s",
    tokens: "2,109",
    cost: "$0.0098",
    time: "live",
  },
];

const timeline: TimelineItem[] = [
  {
    id: "agent",
    label: "Support orchestrator",
    kind: "agent",
    start: 0,
    width: 100,
    duration: "4.82s",
    status: "ok",
    summary:
      "Completed with 8 operations across model, memory, and tool spans.",
  },
  {
    id: "prompt",
    label: "Render support prompt",
    kind: "prompt",
    start: 2,
    width: 7,
    duration: "318ms",
    status: "ok",
    summary:
      "System, policy, and customer context combined into 6,120 input tokens.",
    input:
      "You are the senior support resolution agent. Follow the refund policy and cite evidence.",
  },
  {
    id: "memory",
    label: "Retrieve customer memory",
    kind: "memory",
    start: 10,
    width: 15,
    duration: "724ms",
    status: "ok",
    summary: "Retrieved 4 of 20 candidates. Highest cosine similarity: 0.94.",
    output:
      "Customer tier: Enterprise · Region: APAC · Account tenure: 38 months",
  },
  {
    id: "model",
    label: "Plan resolution",
    kind: "model",
    start: 27,
    width: 27,
    duration: "1.29s",
    status: "ok",
    summary: "OpenAI · gpt-5.4 · 6,742 input · 521 output tokens · $0.0314",
    output:
      "The request is eligible. Verify the original payment and issue a prorated refund.",
  },
  {
    id: "tool-a",
    label: "lookup_transaction",
    kind: "tool",
    start: 56,
    width: 13,
    duration: "612ms",
    status: "ok",
    summary: "Tool completed on first attempt. Replay policy: recorded.",
    input: '{ "accountId": "acct_•••91", "window": "90d" }',
    output: '{ "transactionId": "txn_•••43", "status": "settled" }',
  },
  {
    id: "tool-b",
    label: "issue_refund",
    kind: "tool",
    start: 71,
    width: 11,
    duration: "541ms",
    status: "ok",
    summary: "Sensitive fields redacted. Side-effect policy: unsafe.",
    input: '{ "transactionId": "txn_•••43", "amount": 184.00 }',
    output: '{ "refundId": "ref_•••12", "status": "queued" }',
  },
  {
    id: "response",
    label: "Compose response",
    kind: "model",
    start: 84,
    width: 15,
    duration: "708ms",
    status: "ok",
    summary: "OpenAI · gpt-5.4 · 978 output tokens · $0.0157",
    output:
      "Your refund has been approved and is now processing. It should arrive within 5–7 business days.",
  },
];

export default function Home() {
  const [query, setQuery] = useState("");
  const [activeSession, setActiveSession] = useState(sessions[0]!.id);
  const [activeEvent, setActiveEvent] = useState(timeline[3]!.id);
  const [tab, setTab] = useState<"overview" | "input" | "output" | "json">(
    "overview",
  );
  const filtered = useMemo(
    () =>
      sessions.filter((session) =>
        `${session.name} ${session.agent} ${session.model}`
          .toLowerCase()
          .includes(query.toLowerCase()),
      ),
    [query],
  );
  const selectedSession =
    sessions.find((session) => session.id === activeSession) ?? sessions[0]!;
  const selectedEvent =
    timeline.find((event) => event.id === activeEvent) ?? timeline[0]!;

  return (
    <main className="shell">
      <header className="topbar">
        <div className="brand">
          <span className="mark" aria-hidden="true">
            <i />
            <i />
            <i />
          </span>
          <strong>AgentifAI</strong>
          <span className="edition">LOCAL</span>
        </div>
        <nav aria-label="Primary navigation">
          <button className="nav-active">Sessions</button>
          <button>Benchmarks</button>
          <button>Costs</button>
          <button>Plugins</button>
        </nav>
        <div className="top-actions">
          <span className="ingest">
            <i /> Ingesting
          </span>
          <button className="icon-button" aria-label="Open command menu">
            ⌘ K
          </button>
          <button className="avatar" aria-label="Account menu">
            AL
          </button>
        </div>
      </header>

      <section className="workspace">
        <aside className="sessions-panel">
          <div className="panel-heading">
            <div>
              <p className="eyebrow">OBSERVABILITY</p>
              <h1>Agent sessions</h1>
            </div>
            <button className="new-button" aria-label="Record new session">
              ＋
            </button>
          </div>
          <label className="search">
            <span aria-hidden="true">⌕</span>
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search runs, agents, models…"
              aria-label="Search sessions"
            />
            <kbd>/</kbd>
          </label>
          <div className="filters">
            <button className="filter-active">
              All <span>24</span>
            </button>
            <button>
              Errors <span>3</span>
            </button>
            <button>
              Live <span>1</span>
            </button>
          </div>
          <div className="session-list">
            {filtered.map((session) => (
              <button
                className={`session-card ${activeSession === session.id ? "selected" : ""}`}
                key={session.id}
                onClick={() => setActiveSession(session.id)}
              >
                <div className="session-card-top">
                  <span className={`status-dot ${session.status}`} />
                  <strong>{session.name}</strong>
                  <time>{session.time}</time>
                </div>
                <p>{session.agent}</p>
                <div className="session-meta">
                  <span>{session.model}</span>
                  <span>{session.duration}</span>
                  <span>{session.tokens} tok</span>
                  <span>{session.cost}</span>
                </div>
              </button>
            ))}
            {filtered.length === 0 && (
              <p className="empty">No sessions match that search.</p>
            )}
          </div>
          <div className="retention">
            <span>Local storage</span>
            <span>1.8 GB of 10 GB</span>
            <i>
              <b />
            </i>
          </div>
        </aside>

        <section className="trace-panel">
          <div className="trace-heading">
            <div>
              <div className="breadcrumb">
                Sessions <span>/</span> {selectedSession.id}
              </div>
              <h2>{selectedSession.name}</h2>
            </div>
            <div className="trace-actions">
              <button>Compare</button>
              <button>Export</button>
              <button className="replay">▶ Replay</button>
            </div>
          </div>

          <div className="metrics">
            <article>
              <span>STATUS</span>
              <strong className="healthy">● {selectedSession.status}</strong>
            </article>
            <article>
              <span>DURATION</span>
              <strong>{selectedSession.duration}</strong>
              <small>p50 3.91s</small>
            </article>
            <article>
              <span>TOKENS</span>
              <strong>{selectedSession.tokens}</strong>
              <small>7.1k in · 1.1k out</small>
            </article>
            <article>
              <span>EST. COST</span>
              <strong>{selectedSession.cost}</strong>
              <small>2 model calls</small>
            </article>
            <article>
              <span>OPERATIONS</span>
              <strong>8</strong>
              <small>2 tools · 1 memory</small>
            </article>
          </div>

          <div className="timeline-toolbar">
            <div className="view-switcher">
              <button className="active">Waterfall</button>
              <button>Events</button>
            </div>
            <div className="legend">
              <span>
                <i className="model" /> Model
              </span>
              <span>
                <i className="tool" /> Tool
              </span>
              <span>
                <i className="memory" /> Memory
              </span>
            </div>
            <div className="zoom">
              <button aria-label="Zoom out">−</button>
              <span>100%</span>
              <button aria-label="Zoom in">＋</button>
            </div>
          </div>

          <div
            className="waterfall"
            role="tree"
            aria-label="Execution waterfall"
          >
            <div className="scale">
              <span>0ms</span>
              <span>1s</span>
              <span>2s</span>
              <span>3s</span>
              <span>4s</span>
              <span>4.82s</span>
            </div>
            {timeline.map((event) => (
              <button
                key={event.id}
                className={`waterfall-row ${activeEvent === event.id ? "active" : ""}`}
                onClick={() => setActiveEvent(event.id)}
                role="treeitem"
                aria-selected={activeEvent === event.id}
              >
                <span className="event-label">
                  <i className={event.kind} />
                  {event.label}
                </span>
                <span className="bar-space">
                  <i
                    className={`event-bar ${event.kind}`}
                    style={{
                      left: `${event.start}%`,
                      width: `${event.width}%`,
                    }}
                  >
                    {event.width > 12 ? event.duration : ""}
                  </i>
                </span>
                <span className="event-duration">{event.duration}</span>
              </button>
            ))}
          </div>
        </section>

        <aside className="inspector">
          <div className="inspector-heading">
            <div>
              <span className={`event-icon ${selectedEvent.kind}`} />{" "}
              <strong>{selectedEvent.label}</strong>
            </div>
            <button aria-label="Close inspector">×</button>
          </div>
          <div className="inspector-tabs">
            {(["overview", "input", "output", "json"] as const).map((item) => (
              <button
                className={tab === item ? "active" : ""}
                key={item}
                onClick={() => setTab(item)}
              >
                {item}
              </button>
            ))}
          </div>
          {tab === "overview" && (
            <div className="detail-body">
              <section>
                <h3>Summary</h3>
                <p>{selectedEvent.summary}</p>
              </section>
              <dl>
                <div>
                  <dt>Type</dt>
                  <dd>{selectedEvent.kind}</dd>
                </div>
                <div>
                  <dt>Status</dt>
                  <dd className="healthy">● {selectedEvent.status}</dd>
                </div>
                <div>
                  <dt>Duration</dt>
                  <dd>{selectedEvent.duration}</dd>
                </div>
                <div>
                  <dt>Span ID</dt>
                  <dd className="mono">a91f…{selectedEvent.id}</dd>
                </div>
              </dl>
              <section>
                <h3>Token usage</h3>
                <div className="token-bar">
                  <i />
                  <i />
                </div>
                <div className="token-key">
                  <span>
                    Input <b>6,742</b>
                  </span>
                  <span>
                    Output <b>521</b>
                  </span>
                </div>
              </section>
              <section className="attributes">
                <h3>
                  Attributes <span>6</span>
                </h3>
                <p>
                  <code>gen_ai.system</code>
                  <b>openai</b>
                </p>
                <p>
                  <code>gen_ai.request.model</code>
                  <b>gpt-5.4</b>
                </p>
                <p>
                  <code>agentifai.redacted</code>
                  <b>true</b>
                </p>
              </section>
            </div>
          )}
          {tab === "input" && (
            <pre className="payload">
              {selectedEvent.input ?? "No captured input for this event."}
            </pre>
          )}
          {tab === "output" && (
            <pre className="payload">
              {selectedEvent.output ?? "No captured output for this event."}
            </pre>
          )}
          {tab === "json" && (
            <pre className="payload">
              {JSON.stringify(selectedEvent, null, 2)}
            </pre>
          )}
          <footer className="redaction-note">
            <span>◇</span>
            <p>
              <strong>Privacy protected</strong>Known secrets and identifiers
              were redacted before storage.
            </p>
          </footer>
        </aside>
      </section>
    </main>
  );
}
