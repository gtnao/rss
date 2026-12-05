import { AsyncLocalStorage } from "node:async_hooks";
import { Hono } from "hono";
import { createRequestHandler } from "react-router";
import {
  type Appearance,
  setRequestAppearance,
} from "@/app/_helpers/appearance";
import { getAiProviders } from "@/di/ai-providers";
import { getArticleContentStore } from "@/di/article-content-store";
import { getFeedFetchQueue } from "@/di/feed-fetch-queue";
import { getSummarizer } from "@/di/summarizer";
import { getTextEmbedder } from "@/di/text-embedder";
import { retentionCutoff } from "@/domain/retention";
import { summaryLanguageOf } from "@/domain/settings";
import type { Place } from "@/i18n/config";
import { setRequestPlace } from "@/i18n/translate";
import { getPrisma } from "@/prisma/client";
import { readSettings } from "@/queries/setting";
import { indexArticleTexts } from "@/usecases/article/index-texts";
import { purgeArticles } from "@/usecases/article/purge";
import { writeDigest } from "@/usecases/digest/write";
import { enqueueFeeds } from "@/usecases/feed/enqueue-all";
import { groupStories } from "@/usecases/story/group";
import { accessGuard } from "./access";
import { followInterests } from "./interests";
import { queueHandlers } from "./queues";

const requestHandler = createRequestHandler(
  () => import("virtual:react-router/server-build"),
  import.meta.env.MODE,
);

const app = new Hono<{ Bindings: Env }>();

// Before anything else: nothing is answered that did not come through
// Cloudflare Access.
app.use("*", accessGuard());

app.get("/api/health", async (c) => {
  await getPrisma().$queryRaw`SELECT 1`;
  await c.env.BUCKET.head("health");
  return c.json({ ok: true });
});
// Every page is answered in the language and zone the reader set.
const place = new AsyncLocalStorage<Place & Appearance>();
setRequestPlace(() => place.getStore());
setRequestAppearance(() => place.getStore());
app.all("*", async (c) => {
  const settings = await readSettings(getPrisma());
  return place.run(
    {
      locale: settings.language,
      timeZone: settings.timeZone,
      theme: settings.theme,
      font: settings.font,
    },
    () => requestHandler(c.req.raw),
  );
});

export default {
  fetch: app.fetch,

  async scheduled() {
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
  },

  async queue(batch) {
    const handle = queueHandlers[batch.queue];
    if (handle == null) {
      throw new Error(`No handler for the queue ${batch.queue}`);
    }
    for (const message of batch.messages) {
      await handle(message);
    }
  },
} satisfies ExportedHandler<Env>;
