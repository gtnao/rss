import type { AiModel } from "@/domain/ai-model";
import type { TokenUsage } from "@/domain/usage";

// Something that makes out what a reader is interested in, and judges
// articles against it.
export interface InterestAdvisor {
  // What the reader seems interested in, as a short Markdown list in the
  // language asked for, from what was made out before and what they did
  // since. Null when it could not be had.
  profile(args: {
    model: AiModel;
    language: string;
    // What was made out before. May be empty.
    learned: string;
    // What the reader did with articles lately.
    signals: {
      title: string;
      feed: string | null;
      // favorite and readLater are kept on purpose. opened was only read.
      kind: "favorite" | "readLater" | "opened";
    }[];
  }): Promise<{ profile: string; usage: TokenUsage } | null>;

  // How well each article suits the interests, with why in one sentence in
  // the language asked for. Articles may be left out. Null when the
  // judgment could not be had.
  rate(args: {
    model: AiModel;
    language: string;
    // The reader's interests (see the interest profile of the domain).
    // What is known of the reader's interests, and what they said they do
    // not want to see. Either may be missing.
    profile: string | null;
    avoid: string | null;
    articles: {
      id: string;
      title: string;
      excerpt: string | null;
      feed: string | null;
    }[];
  }): Promise<{
    ratings: { id: string; score: number; reason: string; muted: boolean }[];
    usage: TokenUsage;
  } | null>;
}
