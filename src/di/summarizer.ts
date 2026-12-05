import { createAnthropicSummarizer } from "@/adapters/anthropic/summarizer";
import { createOpenAISummarizer } from "@/adapters/openai/summarizer";
import type { AiProvider } from "@/domain/ai-model";
import type { Summarizer } from "@/ports/summarizer";
import { aiProviderKey } from "./ai-providers";

const config = { timeoutMs: 60_000, maxCharacters: 60_000 };

// Asks the provider of the model it is given.
export function getSummarizer(): Summarizer {
  return {
    async summarize(args) {
      return (await of(args.model.provider)?.summarize(args)) ?? null;
    },
    async digest(args) {
      return (await of(args.model.provider)?.digest(args)) ?? null;
    },
  };
}

function of(provider: AiProvider): Summarizer | null {
  const made = summarizers.get(provider);
  if (made != null) {
    return made;
  }
  const apiKey = aiProviderKey(provider);
  if (apiKey == null) {
    return null;
  }
  const summarizer =
    provider === "openai"
      ? createOpenAISummarizer({ apiKey, ...config })
      : createAnthropicSummarizer({ apiKey, ...config });
  summarizers.set(provider, summarizer);
  return summarizer;
}

const summarizers = new Map<AiProvider, Summarizer>();
