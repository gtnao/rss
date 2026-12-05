import Anthropic from "@anthropic-ai/sdk";
import type { ModelSource } from "@/ports/model-source";

type Config = { apiKey: string; timeoutMs: number };

export function createAnthropicModelSource(config: Config): ModelSource {
  const client = new Anthropic({
    apiKey: config.apiKey,
    timeout: config.timeoutMs,
    maxRetries: 0,
  });
  return {
    async list() {
      try {
        const models: { id: string; created_at: string }[] = [];
        for await (const model of client.models.list()) {
          models.push(model);
        }
        return models
          .sort((one, other) => other.created_at.localeCompare(one.created_at))
          .map((model) => model.id);
      } catch (error) {
        console.error("anthropic models", error);
        return [];
      }
    },
  };
}
