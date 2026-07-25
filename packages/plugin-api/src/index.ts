import type { Recorder } from "@agentifai-oss/recorder";

export type PluginCapability =
  | "capture.model"
  | "capture.tool"
  | "capture.memory"
  | "capture.streaming"
  | "capture.cost";

export type PluginManifest = {
  id: string;
  version: string;
  pluginApi: string;
  kind: Array<"provider" | "framework" | "transport">;
  capabilities: PluginCapability[];
  source?: { name: string; versions: string };
};

export type PluginContext = {
  recorder: Recorder;
  diagnostics: {
    debug(message: string): void;
    warn(message: string): void;
    error(message: string): void;
  };
};

export interface PluginInstance {
  start(): void | Promise<void>;
  stop(): void | Promise<void>;
}

export interface AgentifAIPlugin<TConfig = unknown> {
  readonly manifest: PluginManifest;
  create(context: PluginContext, config: TConfig): PluginInstance;
}

export function validateManifest(manifest: PluginManifest): string[] {
  const errors: string[] = [];
  if (!/^(?:@[\w-]+\/)?[\w.-]+$/.test(manifest.id))
    errors.push("manifest.id is invalid");
  if (!/^\d+\.\d+\.\d+/.test(manifest.version))
    errors.push("manifest.version must be semver");
  if (!manifest.pluginApi.includes("0.1"))
    errors.push("manifest.pluginApi must declare 0.1 compatibility");
  if (manifest.kind.length === 0)
    errors.push("manifest.kind must not be empty");
  if (manifest.capabilities.length === 0)
    errors.push("manifest.capabilities must not be empty");
  return errors;
}
