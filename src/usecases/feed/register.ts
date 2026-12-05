import { feedTitle, normalizeFeedUrl } from "@/domain/feed";
import type { FeedFetchQueue } from "@/ports/feed-fetch-queue";
import type { FeedSource } from "@/ports/feed-source";
import type { SiteIconSource } from "@/ports/site-icon-source";
import { getPrisma } from "@/prisma/client";
import type { UsecaseResult } from "@/usecases/_helpers/result";

type Args = {
  deps: {
    feedSource: FeedSource;
    siteIconSource: SiteIconSource;
    feedFetchQueue: FeedFetchQueue;
  };
  input: { url: string };
};

type Result = UsecaseResult<
  | { kind: "invalidUrl" }
  | { kind: "alreadyRegistered" }
  | { kind: "unreachable" }
  | { kind: "notFeed" },
  { feedId: string }
>;

// Reads the feed once, to refuse what is not a feed and to learn its title,
// and its site once, for its icon.
// Its articles are stored by the queue's consumer (fetchFeed), like every
// later fetch.
export async function registerFeed({ deps, input }: Args): Promise<Result> {
  const url = normalizeFeedUrl(input.url);
  if (url == null) {
    return { ok: false, failure: { kind: "invalidUrl" } };
  }
  const db = getPrisma();
  const registered = await db.feed.findUnique({
    where: { url },
    select: { id: true },
  });
  if (registered != null) {
    return { ok: false, failure: { kind: "alreadyRegistered" } };
  }
  const fetched = await deps.feedSource.fetch({ url });
  if (!fetched.ok) {
    return { ok: false, failure: { kind: fetched.reason } };
  }
  const siteUrl =
    fetched.feed.siteUrl == null
      ? null
      : normalizeFeedUrl(fetched.feed.siteUrl);
  // A feed without an icon is still a feed.
  const iconUrl =
    siteUrl == null ? null : await deps.siteIconSource.find({ siteUrl });
  const last = await db.feed.aggregate({
    where: { folderId: null },
    _max: { position: true },
  });
  const feed = await db.feed.create({
    data: {
      url,
      title: feedTitle(fetched.feed.title),
      siteUrl,
      iconUrl,
      // After the feeds in no folder, where it starts.
      position: (last._max.position ?? 0) + 1,
    },
    select: { id: true },
  });
  // If this fails the feed stays without articles until the next scheduled
  // fetch, which enqueues every feed.
  await deps.feedFetchQueue.enqueue({ jobs: [{ feedId: feed.id }] });
  return { ok: true, feedId: feed.id };
}
