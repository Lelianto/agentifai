import { spawn, spawnSync } from "node:child_process";
import { mkdtemp, readFile, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { publicPackages } from "./package-metadata.mjs";

const temp = await mkdtemp(join(tmpdir(), "agentifai-consumer-"));
const npmCache = join(tmpdir(), "agentifai-npm-cache");
const repositoryRoot = process.cwd();
const tarballs = {};

for (const packageName of publicPackages) {
  const packed = run("npm", [
    "pack",
    "--json",
    "--ignore-scripts",
    "--pack-destination",
    temp,
    "--workspace",
    packageName,
  ]);
  const report = JSON.parse(packed);
  const filename = report[0]?.filename;
  if (!filename)
    throw new Error(`npm pack did not return a filename for ${packageName}`);
  tarballs[packageName] = `file:${join(temp, filename)}`;
}

await writeFile(
  join(temp, "package.json"),
  JSON.stringify(
    {
      name: "agentifai-isolated-consumer",
      private: true,
      type: "module",
      dependencies: tarballs,
    },
    null,
    2,
  ),
);

await writeFile(
  join(temp, "smoke.mjs"),
  `import { createAgentifAI } from "@agentifai-oss/recorder";
import { agentEventSchema } from "@agentifai-oss/domain";
import { validateManifest } from "@agentifai-oss/plugin-api";
import { toOpenTelemetry } from "@agentifai-oss/telemetry";

const captured = [];
const recorder = createAgentifAI({
  serviceName: "isolated-consumer",
  transport: { async send(events) { captured.push(...events); } }
});

await recorder.session({ name: "package-smoke" }, async (session) => {
  await session.span({ name: "generate", kind: "model" }, async () => "ok");
});

if (captured.length !== 4) throw new Error("Recorder lifecycle was not captured");
if (!captured.every((event) => agentEventSchema.safeParse(event).success)) {
  throw new Error("Published events failed canonical validation");
}
if (validateManifest({
  id: "@agentifai-oss/smoke",
  version: "0.1.0",
  pluginApi: ">=0.1 <0.2",
  kind: ["provider"],
  capabilities: ["capture.model"]
}).length > 0) throw new Error("Plugin manifest validation failed");
if (toOpenTelemetry(captured).length !== 1) throw new Error("Telemetry mapping failed");

console.log("✓ isolated ESM import");
console.log("✓ generated TypeScript declarations");
console.log("✓ recorder lifecycle and schema");
console.log("✓ plugin and telemetry public APIs");
`,
);

await writeFile(
  join(temp, "smoke.ts"),
  `import { createAgentifAI, type RecorderOptions } from "@agentifai-oss/recorder";
import type { AgentEvent } from "@agentifai-oss/domain";
import type { AgentifAIPlugin } from "@agentifai-oss/plugin-api";
import { createServer } from "@agentifai-oss/server";

const options: RecorderOptions = { serviceName: "typed-consumer" };
const recorder = createAgentifAI(options);
const event: AgentEvent | undefined = undefined;
const plugin: AgentifAIPlugin | undefined = undefined;
void recorder;
void event;
void plugin;
void createServer;
`,
);

run("npm", ["install", "--ignore-scripts", "--no-audit", "--no-fund"], temp);
run(
  process.execPath,
  [
    join(repositoryRoot, "node_modules", "typescript", "bin", "tsc"),
    "--noEmit",
    "--strict",
    "--target",
    "ES2023",
    "--module",
    "NodeNext",
    "--moduleResolution",
    "NodeNext",
    "smoke.ts",
  ],
  temp,
  true,
);
run(process.execPath, ["smoke.mjs"], temp, true);

const cliPackage = JSON.parse(
  await readFile(
    join(temp, "node_modules", "@agentifai-oss", "cli", "package.json"),
    "utf8",
  ),
);
if (cliPackage.bin?.agentifai !== "./dist/index.js")
  throw new Error("CLI bin entry is invalid");
run(
  process.execPath,
  ["node_modules/@agentifai-oss/cli/dist/index.js", "version"],
  temp,
  true,
);
await verifyCliServer();

console.log(`✓ isolated consumer project: ${temp}`);

async function verifyCliServer() {
  const port = 14_319;
  const child = spawn(
    process.execPath,
    [
      "node_modules/@agentifai-oss/cli/dist/index.js",
      "start",
      "--port",
      String(port),
      "--database",
      join(temp, "cli-smoke.db"),
    ],
    { cwd: temp, env: process.env, stdio: ["ignore", "pipe", "pipe"] },
  );
  let output = "";
  child.stdout.on("data", (chunk) => {
    output += chunk.toString();
  });
  child.stderr.on("data", (chunk) => {
    output += chunk.toString();
  });

  try {
    const deadline = Date.now() + 10_000;
    while (Date.now() < deadline) {
      if (child.exitCode !== null)
        throw new Error(`CLI server exited early:\n${output}`);
      try {
        const response = await fetch(`http://127.0.0.1:${port}/health/ready`);
        if (response.ok) {
          console.log("✓ CLI starts the packaged server");
          return;
        }
      } catch {
        // The child has not bound the port yet.
      }
      await new Promise((resolve) => setTimeout(resolve, 100));
    }
    throw new Error(`CLI server did not become ready:\n${output}`);
  } finally {
    if (child.exitCode === null) {
      child.kill("SIGTERM");
      await new Promise((resolve) => child.once("close", resolve));
    }
  }
}

function run(command, args, cwd = process.cwd(), inherit = false) {
  const result = spawnSync(command, args, {
    cwd,
    encoding: "utf8",
    stdio: inherit ? "inherit" : "pipe",
    env: { ...process.env, NPM_CONFIG_CACHE: npmCache },
  });
  if (result.status !== 0) {
    if (!inherit) {
      process.stdout.write(result.stdout);
      process.stderr.write(result.stderr);
    }
    throw new Error(`${command} ${args.join(" ")} failed`);
  }
  return result.stdout;
}
