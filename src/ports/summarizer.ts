// Something that says what an article says, in short.
export interface Summarizer {
  // Markdown, in the language asked for (as in BCP 47: ja, en). Null when the
  // summary could not be had.
  summarize(args: {
    title: string;
    markdown: string;
    language: string;
  }): Promise<string | null>;
}
