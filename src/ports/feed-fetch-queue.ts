export type FeedFetchJob = { feedId: string };

export interface FeedFetchQueue {
  enqueue(args: { jobs: FeedFetchJob[] }): Promise<void>;
}
