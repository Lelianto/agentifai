import cors from "@fastify/cors";
import websocket from "@fastify/websocket";
import Fastify, { type FastifyInstance } from "fastify";
import type { RawData, WebSocket } from "ws";
import { AcceptEvents, QuerySessions } from "@agentifai-oss/application";
import { eventBatchSchema } from "@agentifai-oss/domain";
import { Redactor } from "@agentifai-oss/recorder";
import { SQLiteStore } from "@agentifai-oss/storage-sqlite";

export type ServerOptions = {
  databasePath?: string;
  logger?: boolean;
};

export async function createServer(
  options: ServerOptions = {},
): Promise<FastifyInstance> {
  const app = Fastify({
    logger: options.logger ?? true,
    bodyLimit: 5 * 1024 * 1024,
    requestIdHeader: "x-request-id",
  });
  await app.register(cors, {
    origin: /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/,
  });
  await app.register(websocket);

  const store = new SQLiteStore(options.databasePath ?? "agentifai.db");
  const redactor = new Redactor();
  const accept = new AcceptEvents(store, store, redactor);
  const query = new QuerySessions(store, store);
  const subscriptions = new Map<string, Set<WebSocket>>();

  app.addHook("onClose", () => store.close());

  app.get("/health/live", () => ({ status: "ok" }));
  app.get("/health/ready", () => ({ status: "ready", storage: "sqlite" }));

  app.post("/api/v1/events:batch", async (request, reply) => {
    const batch = eventBatchSchema.safeParse(request.body);
    if (!batch.success) {
      return reply.code(400).send({
        code: "INVALID_SCHEMA",
        requestId: request.id,
        issues: batch.error.issues.map((issue) => ({
          path: issue.path.join("."),
          message: issue.message,
        })),
      });
    }
    const result = await accept.execute(batch.data.events);
    for (const sessionId of new Set(
      batch.data.events.map((event) => event.sessionId),
    )) {
      const message = JSON.stringify({
        apiVersion: "1",
        type: "session.updated",
        sessionId,
        revision: (await query.get(sessionId))?.projectionRevision ?? 0,
      });
      for (const socket of subscriptions.get(sessionId) ?? []) {
        if (socket.readyState === socket.OPEN) socket.send(message);
      }
    }
    return reply.code(202).send({ batchId: batch.data.batchId, ...result });
  });

  app.get<{
    Querystring: {
      status?: string;
      agent?: string;
      query?: string;
      limit?: string;
    };
  }>("/api/v1/sessions", async (request) => {
    const limit = request.query.limit ? Number(request.query.limit) : 100;
    const filters = {
      ...(request.query.status ? { status: request.query.status } : {}),
      ...(request.query.agent ? { agent: request.query.agent } : {}),
      ...(request.query.query ? { query: request.query.query } : {}),
      limit: Number.isFinite(limit) ? limit : 100,
    };
    return { data: await query.list(filters), nextCursor: null };
  });

  app.get<{ Params: { id: string } }>(
    "/api/v1/sessions/:id",
    async (request, reply) => {
      const session = await query.get(request.params.id);
      return (
        session ??
        reply
          .code(404)
          .send({ code: "SESSION_NOT_FOUND", requestId: request.id })
      );
    },
  );

  app.get<{ Params: { id: string } }>(
    "/api/v1/sessions/:id/timeline",
    async (request) => ({
      data: await query.timeline(request.params.id),
      nextCursor: null,
    }),
  );

  app.get<{ Params: { id: string; eventId: string } }>(
    "/api/v1/sessions/:id/events/:eventId",
    async (request, reply) => {
      const event = await query.event(
        request.params.id,
        request.params.eventId,
      );
      return (
        event ??
        reply.code(404).send({ code: "EVENT_NOT_FOUND", requestId: request.id })
      );
    },
  );

  app.get<{ Params: { id: string } }>(
    "/api/v1/sessions/:id/export",
    async (request, reply) => {
      const events = await query.export(request.params.id);
      if (events.length === 0)
        return reply
          .code(404)
          .send({ code: "SESSION_NOT_FOUND", requestId: request.id });
      reply.header(
        "content-disposition",
        `attachment; filename="agentifai-${request.params.id}.json"`,
      );
      return {
        schemaVersion: "1.0",
        exportedAt: new Date().toISOString(),
        events,
      };
    },
  );

  app.get("/api/v1/live", { websocket: true }, (socket) => {
    socket.on("message", (raw) => {
      try {
        const message = JSON.parse(decodeMessage(raw)) as {
          type?: string;
          sessionId?: string;
        };
        if (message.type === "subscribe.session" && message.sessionId) {
          const set =
            subscriptions.get(message.sessionId) ?? new Set<WebSocket>();
          set.add(socket);
          subscriptions.set(message.sessionId, set);
        }
        if (message.type === "unsubscribe.session" && message.sessionId) {
          subscriptions.get(message.sessionId)?.delete(socket);
        }
        if (message.type === "ping")
          socket.send(JSON.stringify({ apiVersion: "1", type: "pong" }));
      } catch {
        socket.send(
          JSON.stringify({
            apiVersion: "1",
            type: "error",
            code: "INVALID_MESSAGE",
          }),
        );
      }
    });
    socket.on("close", () => {
      for (const set of subscriptions.values()) set.delete(socket);
    });
  });

  return app;
}

function decodeMessage(raw: RawData): string {
  if (typeof raw === "string") return raw;
  if (Buffer.isBuffer(raw)) return raw.toString("utf8");
  if (raw instanceof ArrayBuffer) return Buffer.from(raw).toString("utf8");
  return Buffer.concat(raw).toString("utf8");
}
