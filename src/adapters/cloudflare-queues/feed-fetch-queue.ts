import type { FeedFetchJob, FeedFetchQueue } from "@/ports/feed-fetch-queue";

type Config = { queue: Queue<FeedFetchJob> };

// What sendBatch takes at once.
const batchSize = 100;

export function createCloudflareFeedFetchQueue(config: Config): FeedFetchQueue {
  return {
    async enqueue({ jobs }) {
      for (let start = 0; start < jobs.length; start += batchSize) {
        await config.queue.sendBatch(
          jobs.slice(start, start + batchSize).map((job) => ({ body: job })),
        );
      }
    },
  };
}
