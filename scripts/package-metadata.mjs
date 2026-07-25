export const publicPackages = [
  "@agentifai-oss/domain",
  "@agentifai-oss/application",
  "@agentifai-oss/recorder",
  "@agentifai-oss/storage-sqlite",
  "@agentifai-oss/server",
  "@agentifai-oss/cli",
  "@agentifai-oss/plugin-api",
  "@agentifai-oss/telemetry",
  "@agentifai-oss/openai",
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
