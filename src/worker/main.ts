import { Hono } from "hono";
import { createRequestHandler } from "react-router";
import { getFeedFetchQueue } from "@/di/feed-fetch-queue";
import { getPrisma } from "@/prisma/client";
import { enqueueFeeds } from "@/usecases/feed/enqueue-all";
import { queueHandlers } from "./queues";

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

export default {
  fetch: app.fetch,

  async scheduled() {
    await enqueueFeeds({ deps: { feedFetchQueue: getFeedFetchQueue() } });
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
