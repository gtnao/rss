import { createOpenAITextEmbedder } from "@/adapters/openai/text-embedder";
import type { TextEmbedder } from "@/ports/text-embedder";
import { aiProviderKey } from "./ai-providers";

// Only OpenAI offers this of the providers the app asks: null where its key
// is not set, and stories are then not told apart.
export function getTextEmbedder(): TextEmbedder | null {
  const apiKey = aiProviderKey("openai");
  if (apiKey == null) {
    return null;
  }
  textEmbedder ??= createOpenAITextEmbedder({ apiKey, timeoutMs: 30_000 });
  return textEmbedder;
}

let textEmbedder: TextEmbedder | undefined;
