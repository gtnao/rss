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

// What becomes of a job: done with, or to be tried again later.
export type JobOutcome = "ack" | "retry";

const feedFetchJobSchema = z.object({
  feedId: z.string(),
  older: z.boolean().optional(),
});
const articleFetchJobSchema = z.object({
  articleId: z.string(),
  task: z.enum(["translate", "summarize"]).optional(),
  asked: z.boolean().optional(),
});

// By the name of the queue in wrangler.jsonc. Each is given the body of a
// message and says what becomes of it.
export const queueHandlers: Record<
  string,
  (body: unknown) => Promise<JobOutcome>
> = {
  "rss-feed-fetch": async (body) => {
    const job = feedFetchJobSchema.safeParse(body);
    if (!job.success) {
      console.error("Dropped a feed fetch job that could not be read");
      return "ack";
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
      return "ack";
    }
    switch (result.failure.kind) {
      // The feed was removed after the job was enqueued.
      case "notFound":
        return "ack";
      case "unreachable":
      case "notFeed":
        return "retry";
    }
  },

  "rss-article-fetch": async (body) => {
    const job = articleFetchJobSchema.safeParse(body);
    if (!job.success) {
      console.error("Dropped an article fetch job that could not be read");
      return "ack";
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
          asked: job.data.asked === true,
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
      return "ack";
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
      return "ack";
    }
    switch (result.failure.kind) {
      // The job is enqueued before its article is stored, so the article may
      // not be there yet.
      case "notFound":
      case "unreachable":
        return "retry";
      // The same page would read the same way again.
      case "unreadable":
        return "ack";
    }
  },
};
