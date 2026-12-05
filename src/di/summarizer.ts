import { env } from "cloudflare:workers";
import { createOpenAISummarizer } from "@/adapters/openai/summarizer";
import type { Summarizer } from "@/ports/summarizer";

export function getSummarizer(): Summarizer {
  summarizer ??= createOpenAISummarizer({
    apiKey: env.OPENAI_API_KEY,
    model: "gpt-5-mini",
    timeoutMs: 60_000,
    maxCharacters: 60_000,
  });
  return summarizer;
}

let summarizer: Summarizer | undefined;
