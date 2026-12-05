import type { AiProvider } from "@/domain/ai-model";
import type { ModelSource } from "@/ports/model-source";
import { aiProviderKey } from "./ai-providers";

// The source of the provider's models, or null where it cannot be asked.
export function getModelSource(provider: AiProvider): ModelSource | null {
  const apiKey = aiProviderKey(provider);
  if (apiKey == null) {
    return null;
  }
  const config = { apiKey, timeoutMs: 5_000 };
  return {
    // Loaded when asked: see the other providers' wiring.
    async list() {
      const source =
        provider === "openai"
          ? (
              await import("@/adapters/openai/model-source")
            ).createOpenAIModelSource(config)
          : (
              await import("@/adapters/anthropic/model-source")
            ).createAnthropicModelSource(config);
      return source.list();
    },
  };
}
