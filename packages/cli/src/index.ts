#!/usr/bin/env node

import { readFileSync } from "node:fs";
import { access, mkdir } from "node:fs/promises";
import { dirname, resolve } from "node:path";

const VERSION = (
  JSON.parse(
    readFileSync(new URL("../package.json", import.meta.url), "utf8"),
  ) as {
    version: string;
  }
).version;
const args = process.argv.slice(2);
const command = args[0] ?? "help";

switch (command) {
  case "start":
  case "dev":
    await startServer(args.slice(1));
    break;
  case "doctor":
    await doctor(args.slice(1));
    break;
  case "export":
    await exportSession(args.slice(1));
    break;
  case "version":
  case "--version":
  case "-v":
    console.log(VERSION);
    break;
  case "help":
  case "--help":
  case "-h":
    printHelp();
    break;
  default:
    console.error(`Unknown command: ${command}\n`);
    printHelp();
    process.exitCode = 1;
}

async function startServer(commandArgs: string[]) {
  const host =
    option(commandArgs, "--host") ??
    process.env["AGENTIFAI_HOST"] ??
    "127.0.0.1";
  const port = integerOption(
    commandArgs,
    "--port",
    Number(process.env["AGENTIFAI_PORT"] ?? 4319),
  );
  const databasePath =
    option(commandArgs, "--database") ??
    process.env["AGENTIFAI_DATABASE"] ??
    resolve(process.cwd(), ".agentifai", "agentifai.db");

  await mkdir(dirname(databasePath), { recursive: true });
  const { createServer } = await import("@agentifai-oss/server");
  const server = await createServer({
    databasePath,
    logger: commandArgs.includes("--verbose"),
  });
  await server.listen({ host, port });

  console.log(`
AgentifAI ${VERSION}

  API        http://${host}:${port}
  Health     http://${host}:${port}/health/ready
  Database   ${databasePath}
  UI demo    https://agentifai-devtools.lelianto-eko.chatgpt.site

Configure your SDK with:

  endpoint: "http://${host}:${port}"

Press Ctrl+C to stop.
`);

  const close = async () => {
    await server.close();
    process.exit(0);
  };
  process.once("SIGINT", () => void close());
  process.once("SIGTERM", () => void close());
}

async function doctor(commandArgs: string[]) {
  const endpoint = option(commandArgs, "--endpoint") ?? "http://127.0.0.1:4319";
  const databasePath =
    option(commandArgs, "--database") ??
    resolve(process.cwd(), ".agentifai", "agentifai.db");
  const checks: Array<{ name: string; ok: boolean; detail: string }> = [];

  const [major, minor] = process.versions.node.split(".").map(Number);
  const supportedNode =
    (major ?? 0) > 22 || ((major ?? 0) === 22 && (minor ?? 0) >= 13);
  checks.push({
    name: "Node.js",
    ok: supportedNode,
    detail: `${process.version} (requires >=22.13.0)`,
  });

  try {
    await access(dirname(databasePath));
    checks.push({
      name: "Database directory",
      ok: true,
      detail: dirname(databasePath),
    });
  } catch {
    checks.push({
      name: "Database directory",
      ok: false,
      detail: `${dirname(databasePath)} does not exist or is not accessible`,
    });
  }

  try {
    const response = await fetch(
      `${endpoint.replace(/\/$/, "")}/health/ready`,
      {
        signal: AbortSignal.timeout(2_000),
      },
    );
    checks.push({
      name: "AgentifAI server",
      ok: response.ok,
      detail: response.ok ? endpoint : `HTTP ${response.status}`,
    });
  } catch {
    checks.push({
      name: "AgentifAI server",
      ok: false,
      detail: `not reachable at ${endpoint}`,
    });
  }

  for (const check of checks) {
    console.log(
      `${check.ok ? "✓" : "✗"} ${check.name.padEnd(20)} ${check.detail}`,
    );
  }
  if (checks.some((check) => !check.ok)) process.exitCode = 1;
}

async function exportSession(commandArgs: string[]) {
  const sessionId = commandArgs.find((argument) => !argument.startsWith("-"));
  if (!sessionId) {
    console.error("Usage: agentifai export <session-id> [--endpoint URL]");
    process.exitCode = 1;
    return;
  }
  const endpoint = option(commandArgs, "--endpoint") ?? "http://127.0.0.1:4319";
  const response = await fetch(
    `${endpoint.replace(/\/$/, "")}/api/v1/sessions/${encodeURIComponent(sessionId)}/export`,
  );
  if (!response.ok) {
    console.error(`Export failed with HTTP ${response.status}`);
    process.exitCode = 1;
    return;
  }
  console.log(await response.text());
}

function option(commandArgs: string[], name: string): string | undefined {
  const index = commandArgs.indexOf(name);
  return index >= 0 ? commandArgs[index + 1] : undefined;
}

function integerOption(
  commandArgs: string[],
  name: string,
  fallback: number,
): number {
  const raw = option(commandArgs, name);
  if (!raw) return fallback;
  const value = Number(raw);
  if (!Number.isInteger(value) || value < 1 || value > 65_535) {
    throw new Error(`${name} must be an integer between 1 and 65535`);
  }
  return value;
}

function printHelp() {
  console.log(`AgentifAI ${VERSION} — OpenTelemetry & DevTools for AI Agents

Usage:
  agentifai <command> [options]

Commands:
  dev                       Start a local AgentifAI server
  start                     Start an AgentifAI server
  doctor                    Check Node, storage, and server connectivity
  export <session-id>       Export a canonical session as JSON
  version                   Print the CLI version
  help                      Show this help

Server options:
  --host <address>          Bind address (default: 127.0.0.1)
  --port <number>           API port (default: 4319)
  --database <path>         SQLite database path
  --verbose                 Enable structured server logs

Connection options:
  --endpoint <url>          AgentifAI API endpoint

Environment:
  AGENTIFAI_HOST
  AGENTIFAI_PORT
  AGENTIFAI_DATABASE
`);
}
