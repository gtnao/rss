import { AsyncLocalStorage } from "node:async_hooks";
import { Hono } from "hono";
import { createRequestHandler } from "react-router";
import { getFeedFetchQueue } from "@/di/feed-fetch-queue";
import type { Place } from "@/i18n/config";
import { setRequestPlace } from "@/i18n/translate";
import { getPrisma } from "@/prisma/client";
import { readSettings } from "@/queries/setting";
import { enqueueFeeds } from "@/usecases/feed/enqueue-all";
import { followInterests } from "./interests";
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
// Every page is answered in the language and zone the reader set.
const place = new AsyncLocalStorage<Place>();
setRequestPlace(() => place.getStore());
app.all("*", async (c) => {
  const settings = await readSettings(getPrisma());
  return place.run(
    { locale: settings.language, timeZone: settings.timeZone },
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
        // The schedule does not run to the second: a feed due within a few
        // minutes of now counts as due.
        notFetchedSince: new Date(
          Date.now() - (settings.feedFetchIntervalMinutes - 10) * 60_000,
        ),
      },
    });
    // After the feeds are asked for, so that a failure here holds nothing
    // up. What this fetch brings is judged the next time.
    try {
      await followInterests({ force: false });
    } catch (error) {
      console.error("interests", error);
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
