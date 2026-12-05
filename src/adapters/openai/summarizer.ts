import { createOpenAI } from "@ai-sdk/openai";
import { generateText } from "ai";
import { digestInstructions, digestPrompt } from "@/domain/digest";
import type { Summarizer } from "@/ports/summarizer";

type Config = {
  apiKey: string;
  timeoutMs: number;
  // How much of an article is read. The rest is left out.
  maxCharacters: number;
};

export function createOpenAISummarizer(config: Config): Summarizer {
  const openai = createOpenAI({ apiKey: config.apiKey });
  return {
    async summarize({ model, instructions, title, markdown, language }) {
      const languageName =
        new Intl.DisplayNames(["en"], { type: "language" }).of(language) ??
        language;
      try {
        const { text, usage } = await generateText({
          model: openai(model.name),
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
          prompt: `# ${title}\n\n${markdown.slice(0, config.maxCharacters)}`,
          providerOptions: { openai: { reasoningEffort: "low" } },
          abortSignal: AbortSignal.timeout(config.timeoutMs),
          maxRetries: 1,
        });
        const summary = text.trim();
        return summary === ""
          ? null
          : {
              text: summary,
              usage: {
                inputTokens: usage.inputTokens ?? 0,
                outputTokens: usage.outputTokens ?? 0,
              },
            };
      } catch (error) {
        console.error("openai summarize", error);
        return null;
      }
    },

    async digest({ model, language, interests, articles }) {
      const languageName =
        new Intl.DisplayNames(["en"], { type: "language" }).of(language) ??
        language;
      try {
        const { text, usage } = await generateText({
          model: openai(model.name),
          system: digestInstructions(languageName),
          prompt: digestPrompt({ interests, articles }),
          providerOptions: { openai: { reasoningEffort: "low" } },
          abortSignal: AbortSignal.timeout(config.timeoutMs),
          maxRetries: 1,
        });
        const digest = text.trim();
        return digest === ""
          ? null
          : {
              text: digest,
              usage: {
                inputTokens: usage.inputTokens ?? 0,
                outputTokens: usage.outputTokens ?? 0,
              },
            };
      } catch (error) {
        console.error("openai digest", error);
        return null;
      }
    },
  };
}
