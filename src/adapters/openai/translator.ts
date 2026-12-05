import { createOpenAI } from "@ai-sdk/openai";
import { generateText, Output } from "ai";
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

export function createOpenAITranslator(config: Config): Translator {
  const openai = createOpenAI({ apiKey: config.apiKey });
  return {
    async translate({ htmls, language, model }) {
      if (model == null) {
        return null;
      }
      const usage: TokenUsage = { inputTokens: 0, outputTokens: 0 };
      try {
        const batches = await Promise.all(
          segmentBatches(htmls, batchLimit).map(async (batch) => {
            const result = await generateText({
              model: openai(model.name),
              system: translationInstructions(language),
              prompt: JSON.stringify(batch),
              output: Output.object({ schema: translationsSchema }),
              providerOptions: { openai: { reasoningEffort: "low" } },
              abortSignal: AbortSignal.timeout(config.timeoutMs),
              maxRetries: 1,
            });
            usage.inputTokens += result.usage.inputTokens ?? 0;
            usage.outputTokens += result.usage.outputTokens ?? 0;
            const { translations } = result.output;
            return translations.length === batch.length ? translations : null;
          }),
        );
        return batches.some((batch) => batch == null)
          ? null
          : { htmls: batches.flatMap((batch) => batch ?? []), usage };
      } catch (error) {
        console.error("openai translate", error);
        return null;
      }
    },
  };
}
