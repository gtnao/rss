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
export { JobRunner } from "./job-runner";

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

// How long before a job that could not be done is tried again.
const retryDelaySeconds = 60;

export default {
  fetch: app.fetch,

  // What the schedule and the queues set off is done in Durable Objects, one
  // for each job: see JobRunner.
  async scheduled(_controller, env) {
    await env.JOB_RUNNER.get(
      env.JOB_RUNNER.idFromName("scheduled"),
    ).runSchedule();
  },

  async queue(batch, env) {
    for (const message of batch.messages) {
      const outcome = await env.JOB_RUNNER.get(
        env.JOB_RUNNER.idFromName(`${batch.queue}:${message.id}`),
      ).runJob(batch.queue, message.body);
      if (outcome === "ack") {
        message.ack();
      } else {
        message.retry({ delaySeconds: retryDelaySeconds });
      }
    }
  },
} satisfies ExportedHandler<Env>;
