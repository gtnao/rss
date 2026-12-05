import type { TextEmbedder } from "@/ports/text-embedder";
import { aiProviderKey } from "./ai-providers";

// Only OpenAI offers this of the providers the app asks: null where its key
// is not set, and stories are then not told apart.
export function getTextEmbedder(): TextEmbedder | null {
  const apiKey = aiProviderKey("openai");
  if (apiKey == null) {
    return null;
  }
  return {
    // Loaded when asked: see the other providers' wiring.
    async embed(args) {
      textEmbedder ??= (
        await import("@/adapters/openai/text-embedder")
      ).createOpenAITextEmbedder({ apiKey, timeoutMs: 30_000 });
      return textEmbedder.embed(args);
    },
  };
}

let textEmbedder: TextEmbedder | undefined;
