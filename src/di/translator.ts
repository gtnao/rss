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
        service ??= createGoogleTranslator({
          apiKey: env.GOOGLE_TRANSLATE_API_KEY,
          timeoutMs: 20_000,
        });
        return service.translate(args);
      }
      return (await of(args.model.provider)?.translate(args)) ?? null;
    },
  };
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
