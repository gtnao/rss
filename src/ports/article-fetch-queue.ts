export type ArticleFetchJob = { articleId: string };

export interface ArticleFetchQueue {
  enqueue(args: { jobs: ArticleFetchJob[] }): Promise<void>;
}
