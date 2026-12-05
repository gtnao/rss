import type { AiProvider } from "@/domain/ai-model";
import type { Summarizer } from "@/ports/summarizer";
import { aiProviderKey } from "./ai-providers";

const config = { timeoutMs: 60_000, maxCharacters: 60_000 };

// Asks the provider of the model it is given.
export function getSummarizer(): Summarizer {
  return {
    async summarize(args) {
      return (await (await of(args.model.provider))?.summarize(args)) ?? null;
    },
    async digest(args) {
      return (await (await of(args.model.provider))?.digest(args)) ?? null;
    },
  };
}

// Loaded when first asked: what talks to the provider is large, and an
// instance of the Worker that never asks would pay for it as it starts.
async function of(provider: AiProvider): Promise<Summarizer | null> {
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
      ? (await import("@/adapters/openai/summarizer")).createOpenAISummarizer({
          apiKey,
          ...config,
        })
      : (
          await import("@/adapters/anthropic/summarizer")
        ).createAnthropicSummarizer({ apiKey, ...config });
  summarizers.set(provider, summarizer);
  return summarizer;
}

const summarizers = new Map<AiProvider, Summarizer>();
