import { env } from "cloudflare:workers";
import { createCloudflareJobQueue } from "@/adapters/cloudflare-queues/job-queue";
import type { ArticleFetchQueue } from "@/ports/article-fetch-queue";

export function getArticleFetchQueue(): ArticleFetchQueue {
  articleFetchQueue ??= createCloudflareJobQueue({
    queue: env.ARTICLE_FETCH_QUEUE,
  });
  return articleFetchQueue;
}

let articleFetchQueue: ArticleFetchQueue | undefined;
