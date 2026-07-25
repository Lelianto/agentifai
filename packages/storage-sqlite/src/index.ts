import { DatabaseSync } from "node:sqlite";
import type { EventStore, ProjectionStore } from "@agentifai-oss/application";
import type {
  AgentEvent,
  SessionSummary,
  TimelineItem,
} from "@agentifai-oss/domain";

export class SQLiteStore implements EventStore, ProjectionStore {
  private readonly db: DatabaseSync;

  public constructor(path = "agentifai.db") {
    this.db = new DatabaseSync(path);
    this.db.exec(
      "PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON; PRAGMA busy_timeout=5000;",
    );
    this.migrate();
  }

  public async append(events: AgentEvent[]) {
    const insert = this.db.prepare(`
      INSERT OR IGNORE INTO events
      (event_id, session_id, type, occurred_at, observed_at, envelope_json)
      VALUES (?, ?, ?, ?, ?, ?)
    `);
    const accepted: string[] = [];
    const duplicates: string[] = [];
    this.db.exec("BEGIN IMMEDIATE");
    try {
      for (const event of events) {
        const result = insert.run(
          event.eventId,
          event.sessionId,
          event.type,
          event.occurredAt,
          event.observedAt,
          JSON.stringify(event),
        );
        (result.changes === 1 ? accepted : duplicates).push(event.eventId);
      }
      this.db.exec("COMMIT");
    } catch (error) {
      this.db.exec("ROLLBACK");
      throw error;
    }
    return { accepted, duplicates };
  }

  public async listBySession(sessionId: string): Promise<AgentEvent[]> {
    const rows = this.db
      .prepare(
        "SELECT envelope_json FROM events WHERE session_id = ? ORDER BY occurred_at, event_id",
      )
      .all(sessionId) as Array<{ envelope_json: string }>;
    return rows.map((row) => JSON.parse(row.envelope_json) as AgentEvent);
  }

  public async getEvent(
    sessionId: string,
    eventId: string,
  ): Promise<AgentEvent | undefined> {
    const row = this.db
      .prepare(
        "SELECT envelope_json FROM events WHERE session_id = ? AND event_id = ?",
      )
      .get(sessionId, eventId) as { envelope_json: string } | undefined;
    return row ? (JSON.parse(row.envelope_json) as AgentEvent) : undefined;
  }

  public async listSessionIds(): Promise<string[]> {
    const rows = this.db
      .prepare("SELECT DISTINCT session_id FROM events")
      .all() as Array<{
      session_id: string;
    }>;
    return rows.map((row) => row.session_id);
  }

  public async saveSession(summary: SessionSummary): Promise<void> {
    this.db
      .prepare(
        `INSERT INTO sessions (session_id, started_at, summary_json)
         VALUES (?, ?, ?)
         ON CONFLICT(session_id) DO UPDATE SET
           started_at = excluded.started_at,
           summary_json = excluded.summary_json`,
      )
      .run(summary.sessionId, summary.startedAt, JSON.stringify(summary));
  }

  public async saveTimeline(
    sessionId: string,
    items: TimelineItem[],
  ): Promise<void> {
    this.db
      .prepare(
        `INSERT INTO timelines (session_id, items_json)
         VALUES (?, ?)
         ON CONFLICT(session_id) DO UPDATE SET items_json = excluded.items_json`,
      )
      .run(sessionId, JSON.stringify(items));
  }

  public async listSessions(
    filters: {
      status?: string;
      agent?: string;
      query?: string;
      limit?: number;
    } = {},
  ): Promise<SessionSummary[]> {
    const rows = this.db
      .prepare(
        "SELECT summary_json FROM sessions ORDER BY started_at DESC LIMIT ?",
      )
      .all(Math.min(filters.limit ?? 100, 500)) as Array<{
      summary_json: string;
    }>;
    return rows
      .map((row) => JSON.parse(row.summary_json) as SessionSummary)
      .filter((session) => !filters.status || session.status === filters.status)
      .filter(
        (session) => !filters.agent || session.agentName === filters.agent,
      )
      .filter(
        (session) =>
          !filters.query ||
          `${session.name} ${session.agentName} ${session.provider ?? ""} ${session.model ?? ""}`
            .toLowerCase()
            .includes(filters.query.toLowerCase()),
      );
  }

  public async getSession(
    sessionId: string,
  ): Promise<SessionSummary | undefined> {
    const row = this.db
      .prepare("SELECT summary_json FROM sessions WHERE session_id = ?")
      .get(sessionId) as { summary_json: string } | undefined;
    return row ? (JSON.parse(row.summary_json) as SessionSummary) : undefined;
  }

  public async getTimeline(sessionId: string): Promise<TimelineItem[]> {
    const row = this.db
      .prepare("SELECT items_json FROM timelines WHERE session_id = ?")
      .get(sessionId) as { items_json: string } | undefined;
    return row ? (JSON.parse(row.items_json) as TimelineItem[]) : [];
  }

  public close() {
    this.db.close();
  }

  private migrate() {
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS events (
        event_id TEXT PRIMARY KEY,
        session_id TEXT NOT NULL,
        type TEXT NOT NULL,
        occurred_at TEXT NOT NULL,
        observed_at TEXT NOT NULL,
        envelope_json TEXT NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_events_session_time
        ON events(session_id, occurred_at, event_id);
      CREATE TABLE IF NOT EXISTS sessions (
        session_id TEXT PRIMARY KEY,
        started_at TEXT NOT NULL,
        summary_json TEXT NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_sessions_started ON sessions(started_at DESC);
      CREATE TABLE IF NOT EXISTS timelines (
        session_id TEXT PRIMARY KEY,
        items_json TEXT NOT NULL
      );
    `);
  }
}
