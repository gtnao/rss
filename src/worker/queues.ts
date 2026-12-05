import { z } from "zod";
import { getArticleContentStore } from "@/di/article-content-store";
import { getArticleFetchQueue } from "@/di/article-fetch-queue";
import { getArticleSource } from "@/di/article-source";
import { getFeedSource } from "@/di/feed-source";
import { fetchArticle } from "@/usecases/article/fetch";
import { fetchFeed } from "@/usecases/feed/fetch";

const retryDelaySeconds = 60;

const feedFetchJobSchema = z.object({
  feedId: z.string(),
  older: z.boolean().optional(),
});
const articleFetchJobSchema = z.object({ articleId: z.string() });

// By the name of the queue in wrangler.jsonc.
export const queueHandlers: Record<
  string,
  (message: Message<unknown>) => Promise<void>
> = {
  "rss-feed-fetch": async (message) => {
    const job = feedFetchJobSchema.safeParse(message.body);
    if (!job.success) {
      console.error("Dropped a feed fetch job that could not be read");
      message.ack();
      return;
    }
    const result = await fetchFeed({
      deps: {
        feedSource: getFeedSource(),
        articleFetchQueue: getArticleFetchQueue(),
      },
      input: job.data,
    });
    if (result.ok) {
      message.ack();
      return;
    }
    switch (result.failure.kind) {
      // The feed was removed after the job was enqueued.
      case "notFound":
        message.ack();
        break;
      case "unreachable":
      case "notFeed":
        message.retry({ delaySeconds: retryDelaySeconds });
        break;
    }
  },

  "rss-article-fetch": async (message) => {
    const job = articleFetchJobSchema.safeParse(message.body);
    if (!job.success) {
      console.error("Dropped an article fetch job that could not be read");
      message.ack();
      return;
    }
    const result = await fetchArticle({
      deps: {
        articleSource: getArticleSource(),
        articleContentStore: getArticleContentStore(),
      },
      input: job.data,
    });
    if (result.ok) {
      message.ack();
      return;
    }
    switch (result.failure.kind) {
      // The job is enqueued before its article is stored, so the article may
      // not be there yet.
      case "notFound":
      case "unreachable":
        message.retry({ delaySeconds: retryDelaySeconds });
        break;
      // The same page would read the same way again.
      case "unreadable":
        message.ack();
        break;
    }
  },
};
