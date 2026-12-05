import { z } from "zod";
import { getAiProviders } from "@/di/ai-providers";
import { getArticleContentStore } from "@/di/article-content-store";
import { getArticleFetchQueue } from "@/di/article-fetch-queue";
import { getArticleSource } from "@/di/article-source";
import { getFeedSource } from "@/di/feed-source";
import { getSiteIconSource } from "@/di/site-icon-source";
import { getSummarizer } from "@/di/summarizer";
import { getTranslator, hasTranslationService } from "@/di/translator";
import { retentionCutoff } from "@/domain/retention";
import { summaryLanguageOf, translationLanguageOf } from "@/domain/settings";
import { getPrisma } from "@/prisma/client";
import { readSettings } from "@/queries/setting";
import { automateArticle } from "@/usecases/article/automate";
import { fetchArticle } from "@/usecases/article/fetch";
import { fetchFeed } from "@/usecases/feed/fetch";

const retryDelaySeconds = 60;

const feedFetchJobSchema = z.object({
  feedId: z.string(),
  older: z.boolean().optional(),
});
const articleFetchJobSchema = z.object({
  articleId: z.string(),
  task: z.enum(["translate", "summarize"]).optional(),
});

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
    const settings = await readSettings(getPrisma());
    const result = await fetchFeed({
      deps: {
        feedSource: getFeedSource(),
        articleFetchQueue: getArticleFetchQueue(),
        siteIconSource: getSiteIconSource(),
      },
      input: {
        ...job.data,
        itemLimit: settings.feedItemLimit,
        mutedKeywords: settings.mutedKeywords,
        notBefore: retentionCutoff(settings.articleRetentionDays, new Date()),
      },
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
    if (job.data.task != null) {
      const settings = await readSettings(getPrisma());
      const automated = await automateArticle({
        deps: {
          articleContentStore: getArticleContentStore(),
          summarizer: getSummarizer(),
          translator: getTranslator(),
          aiProviders: getAiProviders(),
          translationService: hasTranslationService(),
        },
        input: {
          articleId: job.data.articleId,
          kind: job.data.task,
          language:
            job.data.task === "translate"
              ? translationLanguageOf(settings)
              : summaryLanguageOf(settings),
          timeZone: settings.timeZone,
          settings,
        },
      });
      // Not tried again: the attempt is counted against the day's
      // allowance, and the reader can still ask for it by hand.
      if (!automated.ok) {
        console.error("Could not", job.data.task, "an article unasked");
      }
      message.ack();
      return;
    }
    const result = await fetchArticle({
      deps: {
        articleSource: getArticleSource(),
        articleContentStore: getArticleContentStore(),
        articleFetchQueue: getArticleFetchQueue(),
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
