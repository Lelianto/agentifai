import { spawnSync } from "node:child_process";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  forbiddenTarballPatterns,
  publicPackages,
} from "./package-metadata.mjs";

const npmCache = join(tmpdir(), "agentifai-npm-cache");

for (const packageName of publicPackages) {
  const result = spawnSync(
    "npm",
    [
      "pack",
      "--dry-run",
      "--json",
      "--ignore-scripts",
      "--workspace",
      packageName,
    ],
    {
      cwd: process.cwd(),
      encoding: "utf8",
      env: { ...process.env, NPM_CONFIG_CACHE: npmCache },
    },
  );
  if (result.status !== 0) {
    process.stderr.write(result.stderr);
    throw new Error(`npm pack failed for ${packageName}`);
  }

  const report = JSON.parse(result.stdout);
  const entry = report[0];
  if (!entry || !Array.isArray(entry.files))
    throw new Error(`Invalid npm pack report for ${packageName}`);

  const paths = entry.files.map((file) => file.path);
  const forbidden = paths.filter((path) =>
    forbiddenTarballPatterns.some((pattern) => pattern.test(path)),
  );
  const required = ["package.json", "README.md", "LICENSE"];
  const missing = required.filter((path) => !paths.includes(path));
  if (
    !paths.some((path) => path === "dist/index.js" || path === "dist/app.js")
  ) {
    missing.push("compiled JavaScript entry point");
  }
  if (!paths.some((path) => path.endsWith(".d.ts")))
    missing.push("TypeScript declarations");

  if (forbidden.length > 0 || missing.length > 0) {
    if (forbidden.length > 0)
      console.error(`${packageName}: forbidden files: ${forbidden.join(", ")}`);
    if (missing.length > 0)
      console.error(`${packageName}: missing files: ${missing.join(", ")}`);
    process.exitCode = 1;
  } else {
    console.log(
      `✓ ${packageName.padEnd(30)} ${entry.files.length} files · ${entry.size} bytes`,
    );
  }
}

if (process.exitCode) throw new Error("Package tarball validation failed");
