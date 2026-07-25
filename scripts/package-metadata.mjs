export const publicPackages = [
  "@agentifai/domain",
  "@agentifai/application",
  "@agentifai/recorder",
  "@agentifai/storage-sqlite",
  "@agentifai/server",
  "@agentifai/cli",
  "@agentifai/plugin-api",
  "@agentifai/telemetry",
  "@agentifai/openai",
];

export const forbiddenTarballPatterns = [
  /(^|\/)src\//,
  /(^|\/)tests?\//,
  /\.test\.[cm]?[jt]sx?$/,
  /\.tsbuildinfo$/,
  /(^|\/)\.env(?:\.|$)/,
  /(^|\/)node_modules\//,
  /(^|\/)coverage\//,
];
