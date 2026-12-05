import { env } from "cloudflare:workers";
import { createCloudflareFeedFetchQueue } from "@/adapters/cloudflare-queues/feed-fetch-queue";
import type { FeedFetchQueue } from "@/ports/feed-fetch-queue";

export function getFeedFetchQueue(): FeedFetchQueue {
  feedFetchQueue ??= createCloudflareFeedFetchQueue({
    queue: env.FEED_FETCH_QUEUE,
  });
  return feedFetchQueue;
}

let feedFetchQueue: FeedFetchQueue | undefined;
