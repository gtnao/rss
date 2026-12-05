export type FeedFetchJob = {
  feedId: string;
  // Whether to take what the feed lists past what was taken from it already,
  // instead of only its newest.
  older?: boolean;
};

export interface FeedFetchQueue {
  enqueue(args: { jobs: FeedFetchJob[] }): Promise<void>;
}
