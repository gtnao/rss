import { createOpenAI } from "@ai-sdk/openai";
import { embedMany } from "ai";
import type { TextEmbedder } from "@/ports/text-embedder";

type Config = { apiKey: string; timeoutMs: number };

// Small and cheap, and reads many languages alike. Cut to fewer numbers,
// which tells stories apart as well.
const model = "text-embedding-3-small";
const dimensions = 512;

export function createOpenAITextEmbedder(config: Config): TextEmbedder {
  const openai = createOpenAI({ apiKey: config.apiKey });
  return {
    async embed({ texts }) {
      if (texts.length === 0) {
        return [];
      }
      try {
        const { embeddings } = await embedMany({
          model: openai.embedding(model),
          values: texts,
          providerOptions: { openai: { dimensions } },
          abortSignal: AbortSignal.timeout(config.timeoutMs),
          maxRetries: 1,
        });
        return embeddings.length === texts.length ? embeddings : null;
      } catch (error) {
        console.error("openai embed", error);
        return null;
      }
    },
  };
}
