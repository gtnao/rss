import { AsyncLocalStorage } from "node:async_hooks";
import { Hono } from "hono";
import { createRequestHandler } from "react-router";
import {
  type Appearance,
  setRequestAppearance,
} from "@/app/_helpers/appearance";
import type { Place } from "@/i18n/config";
import { setRequestPlace } from "@/i18n/translate";
import { getPrisma } from "@/prisma/client";
import { readSettings } from "@/queries/setting";
import { accessGuard } from "./access";

export { ChatReplier } from "./chat-replier";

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

  // The scheduled work and the queues bring libraries no page needs: they
  // load when they run, not as an instance of the Worker starts.
  async scheduled() {
    await (await import("./scheduled")).runScheduled();
  },

  async queue(batch) {
    const { queueHandlers } = await import("./queues");
    const handle = queueHandlers[batch.queue];
    if (handle == null) {
      throw new Error(`No handler for the queue ${batch.queue}`);
    }
    for (const message of batch.messages) {
      await handle(message);
    }
  },
} satisfies ExportedHandler<Env>;
