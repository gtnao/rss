import { env } from "cloudflare:workers";
import { createGoogleTranslator } from "@/adapters/google/translator";
import type { Translator } from "@/ports/translator";

export function getTranslator(): Translator {
  translator ??= createGoogleTranslator({
    apiKey: env.GOOGLE_TRANSLATE_API_KEY,
    timeoutMs: 20_000,
  });
  return translator;
}

let translator: Translator | undefined;
