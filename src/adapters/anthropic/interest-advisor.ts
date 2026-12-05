import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import {
  ratingInstructions,
  ratingPrompt,
  ratingsSchema,
} from "@/domain/interest";
import type { TokenUsage } from "@/domain/usage";
import type { InterestAdvisor } from "@/ports/interest-advisor";

type Config = { apiKey: string; timeoutMs: number };

// As much as a profile or a batch of judgments could take, with room for
// the model to think first.
const maxTokens = 16_000;

export function createAnthropicInterestAdvisor(
  config: Config,
): InterestAdvisor {
  const client = new Anthropic({
    apiKey: config.apiKey,
    timeout: config.timeoutMs,
    maxRetries: 1,
  });
  return {
    async profile({ model, language, learned, signals }) {
      const languageName = languageNameOf(language);
      try {
        const message = await client.messages.create({
          model: model.name,
          max_tokens: maxTokens,
          system: [
            "You keep a short profile of what a reader of a feed reader is interested in.",
            "You are given the profile made out before (possibly empty) and what the reader did with articles since: favorite and readLater are articles they chose to keep, which say most; opened are articles they read.",
            `Answer with the updated profile only: a Markdown list of at most twelve items in ${languageName}, each a topic or kind of article with the specifics that tell it apart (technologies, fields, companies, depth), the strongest interests first.`,
            "Keep what still holds, sharpen it with what is new, and drop what the newer reading no longer bears out. Do not list single articles, and do not guess beyond what the titles show.",
          ].join("\n"),
          messages: [
            {
              role: "user",
              content: `# Profile so far\n\n${learned === "" ? "(none)" : learned}\n\n# Since then\n\n${signalLines(signals)}`,
            },
          ],
        });
        // Declined, or cut off before the profile was whole.
        if (
          message.stop_reason === "refusal" ||
          message.stop_reason === "max_tokens"
        ) {
          return null;
        }
        const profile = message.content
          .flatMap((block) => (block.type === "text" ? [block.text] : []))
          .join("")
          .trim();
        return profile === ""
          ? null
          : { profile, usage: tokens(message.usage) };
      } catch (error) {
        console.error("anthropic interest profile", error);
        return null;
      }
    },
    async rate({ model, language, profile, avoid, articles }) {
      const languageName = languageNameOf(language);
      try {
        const message = await client.messages.parse({
          model: model.name,
          max_tokens: maxTokens,
          system: ratingInstructions({
            languageName,
            avoiding: avoid != null,
          }),
          messages: [
            {
              role: "user",
              content: ratingPrompt({
                profile,
                avoid,
                articleLines: articleLines(articles),
              }),
            },
          ],
          output_config: { format: zodOutputFormat(ratingsSchema) },
        });
        if (
          message.stop_reason === "refusal" ||
          message.stop_reason === "max_tokens"
        ) {
          return null;
        }
        const ratings = message.parsed_output?.ratings;
        return ratings == null
          ? null
          : { ratings, usage: tokens(message.usage) };
      } catch (error) {
        console.error("anthropic interest rating", error);
        return null;
      }
    },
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

// What the model read counts whether or not it was read from a cache.
function tokens(usage: {
  input_tokens: number;
  output_tokens: number;
  cache_read_input_tokens?: number | null;
  cache_creation_input_tokens?: number | null;
}): TokenUsage {
  return {
    inputTokens:
      usage.input_tokens +
      (usage.cache_read_input_tokens ?? 0) +
      (usage.cache_creation_input_tokens ?? 0),
    outputTokens: usage.output_tokens,
  };
}
