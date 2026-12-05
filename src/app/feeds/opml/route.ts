import { getFeedFetchQueue } from "@/di/feed-fetch-queue";
import { feedLabel } from "@/domain/feed";
import { appName } from "@/i18n/config";
import { generateSubscriptions, parseSubscriptions } from "@/lib/opml";
import { getPrisma } from "@/prisma/client";
import { readSettings } from "@/queries/setting";
import { importFeeds } from "@/usecases/feed/import";
import type { Route } from "./+types/route";

// As large a list of subscriptions as is read.
const maxBytes = 2_000_000;

// The feeds followed, as a list other readers take (OPML).
export async function loader() {
  const feeds = await getPrisma().feed.findMany({
    select: {
      title: true,
      name: true,
      url: true,
      siteUrl: true,
      linkPattern: true,
      folder: { select: { name: true, position: true } },
    },
    orderBy: [{ position: "asc" }, { id: "asc" }],
  });
  const xml = generateSubscriptions({
    title: appName,
    subscriptions: feeds
      .sort(
        (one, other) =>
          (one.folder?.position ?? 0) - (other.folder?.position ?? 0),
      )
      .map((feed) => ({
        title: feedLabel(feed),
        url: feed.url,
        siteUrl: feed.siteUrl,
        folder: feed.folder?.name ?? null,
        linkPattern: feed.linkPattern,
      })),
  });
  return new Response(xml, {
    headers: {
      "content-type": "text/x-opml; charset=utf-8",
      "content-disposition": 'attachment; filename="feeds.opml"',
    },
  });
}

// Follows the feeds of a list of subscriptions sent as a file.
export async function action({ request }: Route.ActionArgs) {
  const file = (await request.formData()).get("file");
  if (!(file instanceof File) || file.size > maxBytes) {
    return { ok: false as const };
  }
  const subscriptions = parseSubscriptions(await file.text());
  if (subscriptions == null || subscriptions.length === 0) {
    return { ok: false as const };
  }
  const settings = await readSettings(getPrisma());
  const result = await importFeeds({
    deps: { feedFetchQueue: getFeedFetchQueue() },
    input: {
      subscriptions,
      autoTranslate: settings.newFeedAutoTranslate,
      autoSummarize: settings.newFeedAutoSummarize,
    },
  });
  return result.ok
    ? {
        ok: true as const,
        addedCount: result.addedCount,
        skippedCount: result.skippedCount,
      }
    : { ok: false as const };
}
