import type { AiModel } from "@/domain/ai-model";

// Something that says what an article says, in short.
export interface Summarizer {
  // Markdown, in the language asked for (as in BCP 47: ja, en). Null when the
  // summary could not be had.
  summarize(args: {
    model: AiModel;
    // What the reader asks of every summary, in their own words. May be
    // empty.
    instructions: string;
    title: string;
    markdown: string;
    language: string;
  }): Promise<string | null>;
}
