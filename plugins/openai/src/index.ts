import type {
  AgentifAIPlugin,
  PluginContext,
  PluginInstance,
  PluginManifest,
} from "@agentifai-oss/plugin-api";

export type OpenAIAdapterConfig = {
  captureInput?: boolean;
  captureOutput?: boolean;
};

export type OpenAIResponseLike = {
  id?: string;
  model?: string;
  output_text?: string;
  usage?: {
    input_tokens?: number;
    output_tokens?: number;
    total_tokens?: number;
  };
};

export class OpenAIPlugin implements AgentifAIPlugin<OpenAIAdapterConfig> {
  public readonly manifest: PluginManifest = {
    id: "@agentifai-oss/openai",
    version: "0.1.0",
    pluginApi: ">=0.1 <0.2",
    kind: ["provider"],
    capabilities: ["capture.model", "capture.streaming", "capture.cost"],
    source: { name: "openai", versions: ">=4" },
  };

  public create(
    context: PluginContext,
    config: OpenAIAdapterConfig = {},
  ): PluginInstance {
    context.diagnostics.debug(
      `OpenAI capture configured (input=${config.captureInput ?? true}, output=${config.captureOutput ?? true})`,
    );
    return { start: () => undefined, stop: () => undefined };
  }

  public async traceResponse<T extends OpenAIResponseLike>(
    context: PluginContext,
    input: unknown,
    operation: () => Promise<T>,
    config: OpenAIAdapterConfig = {},
  ): Promise<T> {
    return context.recorder.span(
      { name: "openai.responses.create", kind: "model" },
      async (span) => {
        span.record("prompt.rendered", {
          ...(config.captureInput === false ? {} : { input }),
          provider: "openai",
        });
        const response = await operation();
        span.record("model.ended", {
          provider: "openai",
          model: response.model ?? "unknown",
          ...(config.captureOutput === false
            ? {}
            : { output: response.output_text }),
          usage: {
            ...(response.usage?.input_tokens !== undefined
              ? { input: response.usage.input_tokens }
              : {}),
            ...(response.usage?.output_tokens !== undefined
              ? { output: response.usage.output_tokens }
              : {}),
            ...(response.usage?.total_tokens !== undefined
              ? { total: response.usage.total_tokens }
              : {}),
            source: "provider",
          },
          status: "ok",
        });
        return response;
      },
    );
  }
}
