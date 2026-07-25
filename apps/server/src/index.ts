import { createServer } from "./app.js";

const host = process.env["AGENTIFAI_HOST"] ?? "127.0.0.1";
const port = Number(process.env["AGENTIFAI_PORT"] ?? 4319);
const server = await createServer({
  databasePath: process.env["AGENTIFAI_DATABASE"] ?? "agentifai.db",
});

await server.listen({ host, port });
