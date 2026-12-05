import { createOpenAI } from "@ai-sdk/openai";
import { generateText, Output } from "ai";
import { z } from "zod";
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
          system: [
            "You keep a short profile of what a reader of a feed reader is interested in.",
            "You are given the profile made out before (possibly empty) and what the reader did with articles since: favorite and readLater are articles they chose to keep, which say most; opened are articles they read.",
            `Answer with the updated profile only: a Markdown list of at most twelve items in ${languageName}, each a topic or kind of article with the specifics that tell it apart (technologies, fields, companies, depth), the strongest interests first.`,
            "Keep what still holds, sharpen it with what is new, and drop what the newer reading no longer bears out. Do not list single articles, and do not guess beyond what the titles show.",
          ].join("\n"),
          prompt: `# Profile so far\n\n${learned === "" ? "(none)" : learned}\n\n# Since then\n\n${signalLines(signals)}`,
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
    async rate({ model, language, profile, articles }) {
      const languageName = languageNameOf(language);
      try {
        const { output, usage } = await generateText({
          model: openai(model.name),
          system: [
            "You judge which new articles a reader of a feed reader would want to read, from what they are interested in.",
            "Score each article: 3 not to be missed, 2 likely of interest, 1 only loosely related, 0 nothing to them. Most articles are 0 or 1. What the reader wrote of themselves counts for more than what was made out from their reading.",
            `Give a reason for each article scored 2 or 3: a short phrase in ${languageName} that names what in the article the reader cares about, as a label would, without saying that it matches or is of interest. For the others the reason is an empty string.`,
            "Use the ids exactly as given.",
          ].join("\n"),
          prompt: `# The reader's interests\n\n${profile}\n\n# Articles\n\n${articleLines(articles)}`,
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

function signalLines(
  signals: Parameters<InterestAdvisor["profile"]>[0]["signals"],
): string {
  return signals
    .map(
      (signal) =>
        `- [${signal.kind}] ${signal.title}${signal.feed == null ? "" : ` (${signal.feed})`}`,
    )
    .join("\n");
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

const ratingsSchema = z.object({
  ratings: z.array(
    z.object({ id: z.string(), score: z.number(), reason: z.string() }),
  ),
});
