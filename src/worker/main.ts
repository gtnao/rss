import { Hono } from "hono";
import { createRequestHandler } from "react-router";
import { z } from "zod";
import { getArticleContentStore } from "@/di/article-content-store";
import { getFeedFetchQueue } from "@/di/feed-fetch-queue";
import { getFeedSource } from "@/di/feed-source";
import type { FeedFetchJob } from "@/ports/feed-fetch-queue";
import { getPrisma } from "@/prisma/client";
import { enqueueFeeds } from "@/usecases/feed/enqueue-all";
import { fetchFeed } from "@/usecases/feed/fetch";

const requestHandler = createRequestHandler(
  () => import("virtual:react-router/server-build"),
  import.meta.env.MODE,
);

const app = new Hono<{ Bindings: Env }>();

app.get("/api/health", async (c) => {
  await getPrisma().$queryRaw`SELECT 1`;
  await c.env.BUCKET.head("health");
  return c.json({ ok: true });
});
app.all("*", (c) => requestHandler(c.req.raw));

const feedFetchJobSchema = z.object({ feedId: z.string() });

const retryDelaySeconds = 60;

export default {
  fetch: app.fetch,

  async scheduled() {
    await enqueueFeeds({ deps: { feedFetchQueue: getFeedFetchQueue() } });
  },

  async queue(batch) {
    for (const message of batch.messages) {
      const job = feedFetchJobSchema.safeParse(message.body);
      if (!job.success) {
        console.error("Dropped a feed fetch job that could not be read");
        message.ack();
        continue;
      }
      const result = await fetchFeed({
        deps: {
          feedSource: getFeedSource(),
          articleContentStore: getArticleContentStore(),
        },
        input: job.data,
      });
      if (result.ok) {
        message.ack();
        continue;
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
    }
  },
} satisfies ExportedHandler<Env, FeedFetchJob>;
