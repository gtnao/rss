import type { AiModel } from "@/domain/ai-model";
import type { DigestArticle } from "@/domain/digest";
import type { TokenUsage } from "@/domain/usage";

// Something that says what an article says, in short.
export interface Summarizer {
  // Markdown, in the language asked for (as in BCP 47: ja, en), with what
  // the model took to write it. Null when the summary could not be had.
  summarize(args: {
    model: AiModel;
    // What the reader asks of every summary, in their own words. May be
    // empty.
    instructions: string;
    title: string;
    markdown: string;
    language: string;
  }): Promise<{ text: string; usage: TokenUsage } | null>;

  // Tells in brief what a day's articles say: Markdown whose links are
  // those the articles were given with.
  digest(args: {
    model: AiModel;
    language: string;
    // What the reader is interested in, where that is known.
    interests: string | null;
    articles: DigestArticle[];
  }): Promise<{ text: string; usage: TokenUsage } | null>;
}
