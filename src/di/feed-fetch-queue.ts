import { env } from "cloudflare:workers";
import { createCloudflareJobQueue } from "@/adapters/cloudflare-queues/job-queue";
import type { FeedFetchQueue } from "@/ports/feed-fetch-queue";

export function getFeedFetchQueue(): FeedFetchQueue {
  feedFetchQueue ??= createCloudflareJobQueue({ queue: env.FEED_FETCH_QUEUE });
  return feedFetchQueue;
}

let feedFetchQueue: FeedFetchQueue | undefined;
