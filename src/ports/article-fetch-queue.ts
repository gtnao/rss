import type { AutomationKind } from "@/domain/settings";

// What is to be done with an article: its page read (when no task is named),
// or, once it has content, a thing done to it without the reader asking.
export type ArticleFetchJob = {
  articleId: string;
  task?: AutomationKind;
};

export interface ArticleFetchQueue {
  enqueue(args: { jobs: ArticleFetchJob[] }): Promise<void>;
}
