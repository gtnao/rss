import Anthropic from "@anthropic-ai/sdk";
import { digestInstructions, digestPrompt } from "@/domain/digest";
import type { TokenUsage } from "@/domain/usage";
import type { Summarizer } from "@/ports/summarizer";

type Config = {
  apiKey: string;
  timeoutMs: number;
  // How much of an article is read. The rest is left out.
  maxCharacters: number;
};

// As much as a summary could ever take, with room for the model to think
// first.
const maxTokens = 16_000;

export function createAnthropicSummarizer(config: Config): Summarizer {
  const client = new Anthropic({
    apiKey: config.apiKey,
    timeout: config.timeoutMs,
    maxRetries: 1,
  });
  return {
    async summarize({ model, instructions, title, markdown, language }) {
      const languageName =
        new Intl.DisplayNames(["en"], { type: "language" }).of(language) ??
        language;
      try {
        const message = await client.messages.create({
          model: model.name,
          max_tokens: maxTokens,
          system: [
            "You summarize an article for a reader deciding whether to read it in full.",
            `Write in ${languageName}, whatever language the article is in.`,
            "Answer with one sentence that says what the article is about, then a Markdown list of three to five points, each one sentence: what it claims, shows or concludes, with the specifics (names, numbers, versions) it gives.",
            "Say only what the article says. No heading, no preamble, no closing remark.",
            // The sentence is shown alone in lists.
            'Begin the sentence with its subject matter, not with words like "This article".',
            ...(instructions === ""
              ? []
              : [
                  "",
                  "The reader asks this of every summary. Follow it where it does not go against the above:",
                  instructions,
                ]),
          ].join("\n"),
          messages: [
            {
              role: "user",
              content: `# ${title}\n\n${markdown.slice(0, config.maxCharacters)}`,
            },
          ],
        });
        // Declined, or cut off before the summary was whole.
        if (
          message.stop_reason === "refusal" ||
          message.stop_reason === "max_tokens"
        ) {
          return null;
        }
        const summary = message.content
          .flatMap((block) => (block.type === "text" ? [block.text] : []))
          .join("")
          .trim();
        return summary === ""
          ? null
          : { text: summary, usage: tokens(message.usage) };
      } catch (error) {
        console.error("anthropic summarize", error);
        return null;
      }
    },

    async digest({ model, language, interests, articles }) {
      const languageName =
        new Intl.DisplayNames(["en"], { type: "language" }).of(language) ??
        language;
      try {
        const message = await client.messages.create({
          model: model.name,
          max_tokens: maxTokens,
          system: digestInstructions(languageName),
          messages: [
            { role: "user", content: digestPrompt({ interests, articles }) },
          ],
        });
        if (
          message.stop_reason === "refusal" ||
          message.stop_reason === "max_tokens"
        ) {
          return null;
        }
        const digest = message.content
          .flatMap((block) => (block.type === "text" ? [block.text] : []))
          .join("")
          .trim();
        return digest === ""
          ? null
          : { text: digest, usage: tokens(message.usage) };
      } catch (error) {
        console.error("anthropic digest", error);
        return null;
      }
    },
  };
}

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
