import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import {
  segmentBatches,
  translationInstructions,
  translationsSchema,
} from "@/domain/translation";
import type { TokenUsage } from "@/domain/usage";
import type { Translator } from "@/ports/translator";

type Config = { apiKey: string; timeoutMs: number };

// What one request carries: little enough that the answer comes back whole
// and in time.
const batchLimit = { segments: 30, characters: 6_000 };

// As much as a run of pieces could take translated, with room for the model
// to think first.
const maxTokens = 16_000;

export function createAnthropicTranslator(config: Config): Translator {
  const client = new Anthropic({
    apiKey: config.apiKey,
    timeout: config.timeoutMs,
    maxRetries: 1,
  });
  return {
    async translate({ htmls, language, model }) {
      if (model == null) {
        return null;
      }
      const usage: TokenUsage = { inputTokens: 0, outputTokens: 0 };
      try {
        const batches = await Promise.all(
          segmentBatches(htmls, batchLimit).map(async (batch) => {
            const message = await client.messages.parse({
              model: model.name,
              max_tokens: maxTokens,
              system: translationInstructions(language),
              messages: [{ role: "user", content: JSON.stringify(batch) }],
              output_config: { format: zodOutputFormat(translationsSchema) },
            });
            // What the model read counts whether or not it was read from a
            // cache.
            usage.inputTokens +=
              message.usage.input_tokens +
              (message.usage.cache_read_input_tokens ?? 0) +
              (message.usage.cache_creation_input_tokens ?? 0);
            usage.outputTokens += message.usage.output_tokens;
            const translations = message.parsed_output?.translations;
            return message.stop_reason !== "refusal" &&
              message.stop_reason !== "max_tokens" &&
              translations?.length === batch.length
              ? translations
              : null;
          }),
        );
        return batches.some((batch) => batch == null)
          ? null
          : { htmls: batches.flatMap((batch) => batch ?? []), usage };
      } catch (error) {
        console.error("anthropic translate", error);
        return null;
      }
    },
  };
}
