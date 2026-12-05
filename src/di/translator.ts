import { env } from "cloudflare:workers";
import { createAnthropicTranslator } from "@/adapters/anthropic/translator";
import { createGoogleTranslator } from "@/adapters/google/translator";
import { createOpenAITranslator } from "@/adapters/openai/translator";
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
        service ??= createGoogleTranslator({ apiKey, timeoutMs: 20_000 });
        return service.translate(args);
      }
      return (await of(args.model.provider)?.translate(args)) ?? null;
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

function of(provider: AiProvider): Translator | null {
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
      ? createOpenAITranslator({ apiKey, ...config })
      : createAnthropicTranslator({ apiKey, ...config });
  translators.set(provider, translator);
  return translator;
}

let service: Translator | undefined;
const translators = new Map<AiProvider, Translator>();
