import { env } from "cloudflare:workers";
import type { AiProvider } from "@/domain/ai-model";
import type { Translator } from "@/ports/translator";
import { aiProviderKey } from "./ai-providers";

const config = { timeoutMs: 120_000 };

// Asks the provider of the model it is given, or the translation service
// when given none.
export function getTranslator(): Translator {
  return {
    async translate(args) {
      if (args.model == null) {
        const apiKey = serviceKey();
        if (apiKey == null) {
          return null;
        }
        service ??= (
          await import("@/adapters/google/translator")
        ).createGoogleTranslator({ apiKey, timeoutMs: 20_000 });
        return service.translate(args);
      }
      return (await (await of(args.model.provider))?.translate(args)) ?? null;
    },
  };
}

// The key of the translation service, where this copy of the app was given
// one.
function serviceKey(): string | null {
  const key = (env as unknown as Record<string, string | undefined>)
    .GOOGLE_TRANSLATE_API_KEY;
  return key == null || key.trim() === "" ? null : key;
}

export function hasTranslationService(): boolean {
  return serviceKey() != null;
}

// Loaded when first asked: what talks to the provider is large, and an
// instance of the Worker that never asks would pay for it as it starts.
async function of(provider: AiProvider): Promise<Translator | null> {
  const made = translators.get(provider);
  if (made != null) {
    return made;
  }
  const apiKey = aiProviderKey(provider);
  if (apiKey == null) {
    return null;
  }
  const translator =
    provider === "openai"
      ? (await import("@/adapters/openai/translator")).createOpenAITranslator({
          apiKey,
          ...config,
        })
      : (
          await import("@/adapters/anthropic/translator")
        ).createAnthropicTranslator({ apiKey, ...config });
  translators.set(provider, translator);
  return translator;
}

let service: Translator | undefined;
const translators = new Map<AiProvider, Translator>();
