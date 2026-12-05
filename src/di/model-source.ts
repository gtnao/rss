import { createAnthropicModelSource } from "@/adapters/anthropic/model-source";
import { createOpenAIModelSource } from "@/adapters/openai/model-source";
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
  return provider === "openai"
    ? createOpenAIModelSource(config)
    : createAnthropicModelSource(config);
}
