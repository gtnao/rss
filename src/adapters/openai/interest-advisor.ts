import { createOpenAI } from "@ai-sdk/openai";
import { generateText, Output } from "ai";
import {
  profileInstructions,
  profilePrompt,
  ratingInstructions,
  ratingPrompt,
  ratingsSchema,
} from "@/domain/interest";
import type { TokenUsage } from "@/domain/usage";
import type { InterestAdvisor } from "@/ports/interest-advisor";

type Config = { apiKey: string; timeoutMs: number };

export function createOpenAIInterestAdvisor(config: Config): InterestAdvisor {
  const openai = createOpenAI({ apiKey: config.apiKey });
  return {
    async profile({ model, language, learned, signals }) {
      const languageName = languageNameOf(language);
      try {
        const { text, usage } = await generateText({
          model: openai(model.name),
          system: profileInstructions({ languageName }),
          prompt: profilePrompt({ learned, signals }),
          providerOptions: { openai: { reasoningEffort: "low" } },
          abortSignal: AbortSignal.timeout(config.timeoutMs),
          maxRetries: 1,
        });
        const profile = text.trim();
        return profile === "" ? null : { profile, usage: tokens(usage) };
      } catch (error) {
        console.error("openai interest profile", error);
        return null;
      }
    },
    async rate({ model, language, profile, avoid, articles }) {
      const languageName = languageNameOf(language);
      try {
        const { output, usage } = await generateText({
          model: openai(model.name),
          system: ratingInstructions({
            languageName,
            avoiding: avoid != null,
          }),
          prompt: ratingPrompt({
            profile,
            avoid,
            articleLines: articleLines(articles),
          }),
          output: Output.object({ schema: ratingsSchema }),
          providerOptions: { openai: { reasoningEffort: "low" } },
          abortSignal: AbortSignal.timeout(config.timeoutMs),
          maxRetries: 1,
        });
        return { ratings: output.ratings, usage: tokens(usage) };
      } catch (error) {
        console.error("openai interest rating", error);
        return null;
      }
    },
  };
}

function tokens(usage: {
  inputTokens?: number | undefined;
  outputTokens?: number | undefined;
}): TokenUsage {
  return {
    inputTokens: usage.inputTokens ?? 0,
    outputTokens: usage.outputTokens ?? 0,
  };
}

function articleLines(
  articles: Parameters<InterestAdvisor["rate"]>[0]["articles"],
): string {
  return articles
    .map((article) =>
      [
        `id: ${article.id}`,
        `title: ${article.title}`,
        ...(article.feed == null ? [] : [`feed: ${article.feed}`]),
        ...(article.excerpt == null
          ? []
          : [`excerpt: ${article.excerpt.slice(0, maxExcerptCharacters)}`]),
      ].join("\n"),
    )
    .join("\n\n");
}

function languageNameOf(language: string): string {
  return (
    new Intl.DisplayNames(["en"], { type: "language" }).of(language) ?? language
  );
}

// How much of an excerpt is read.
const maxExcerptCharacters = 300;
