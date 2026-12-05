import { getAiProviders } from "@/di/ai-providers";
import { getArticleContentStore } from "@/di/article-content-store";
import { getFeedFetchQueue } from "@/di/feed-fetch-queue";
import { getSummarizer } from "@/di/summarizer";
import { getTextEmbedder } from "@/di/text-embedder";
import { retentionCutoff } from "@/domain/retention";
import { summaryLanguageOf } from "@/domain/settings";
import { getPrisma } from "@/prisma/client";
import { readSettings } from "@/queries/setting";
import { indexArticleTexts } from "@/usecases/article/index-texts";
import { purgeArticles } from "@/usecases/article/purge";
import { writeDigest } from "@/usecases/digest/write";
import { enqueueFeeds } from "@/usecases/feed/enqueue-all";
import { groupStories } from "@/usecases/story/group";
import { followInterests } from "./interests";

// What runs on the schedule. Each part stands alone, so that one failing
// holds nothing else up.
export async function runScheduled(): Promise<void> {
  const settings = await readSettings(getPrisma());
  await enqueueFeeds({
    deps: { feedFetchQueue: getFeedFetchQueue() },
    input: {
      defaultIntervalMinutes: settings.feedFetchIntervalMinutes,
      now: new Date(),
    },
  });
  // After the feeds are asked for, so that a failure here holds nothing
  // up. What this fetch brings is judged the next time.
  try {
    await followInterests({ force: false });
  } catch (error) {
    console.error("interests", error);
  }
  try {
    const textEmbedder = getTextEmbedder();
    if (textEmbedder != null && settings.groupStories) {
      await groupStories({
        deps: { textEmbedder },
        input: { now: new Date(), limit: 60 },
      });
    }
  } catch (error) {
    console.error("stories", error);
  }
  try {
    if (settings.digestEnabled) {
      await writeDigest({
        deps: {
          summarizer: getSummarizer(),
          aiProviders: getAiProviders(),
        },
        input: {
          now: new Date(),
          timeZone: settings.timeZone,
          language: summaryLanguageOf(settings),
          force: false,
          settings,
        },
      });
    }
  } catch (error) {
    console.error("digest", error);
  }
  try {
    const before = retentionCutoff(settings.articleRetentionDays, new Date());
    if (before != null) {
      await purgeArticles({
        deps: { articleContentStore: getArticleContentStore() },
        input: { before, keepUnread: settings.retainUnread, limit: 270 },
      });
    }
  } catch (error) {
    console.error("retention", error);
  }
  try {
    await indexArticleTexts({
      deps: { articleContentStore: getArticleContentStore() },
      input: { limit: 40 },
    });
  } catch (error) {
    console.error("article texts", error);
  }
}
