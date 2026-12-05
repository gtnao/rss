import type { AiModel } from "@/domain/ai-model";
import type { TokenUsage } from "@/domain/usage";

// Something that puts text into another language.
export interface Translator {
  // Pieces of HTML, translated in the order given with their markup kept,
  // with what a model took to do it. Null when the translation could not be
  // had.
  translate(args: {
    htmls: string[];
    // As in BCP 47: ja, en.
    language: string;
    // The model to ask, or null for the translation service.
    model: AiModel | null;
  }): Promise<{ htmls: string[]; usage: TokenUsage | null } | null>;
}
