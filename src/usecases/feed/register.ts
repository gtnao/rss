import {
  feedTitle,
  normalizeFeedLinkPattern,
  normalizeFeedUrl,
} from "@/domain/feed";
import type { FeedFetchQueue } from "@/ports/feed-fetch-queue";
import type {
  FeedLinkGroup,
  FeedSource,
  FetchedFeed,
} from "@/ports/feed-source";
import type { SiteIconSource } from "@/ports/site-icon-source";
import { getPrisma } from "@/prisma/client";
import type { UsecaseResult } from "@/usecases/_helpers/result";

type Args = {
  deps: {
    feedSource: FeedSource;
    siteIconSource: SiteIconSource;
    feedFetchQueue: FeedFetchQueue;
  };
  input: {
    // A feed's address, or that of a page of its site.
    url: string;
    // Given to follow a page that is not a feed, by its links of this shape.
    linkPattern: string | null;
    // What is done to its articles without being asked for, from the first
    // ones on.
    autoTranslate: boolean;
    autoSummarize: boolean;
  };
};

type Result = UsecaseResult<
  | { kind: "invalidUrl" }
  | { kind: "alreadyRegistered" }
  | { kind: "unreachable" }
  | { kind: "notFeed" }
  // The address has no feed, but the page there lists links it could be
  // followed by. Registering again with the pattern of one follows it.
  | { kind: "choosePage"; groups: FeedLinkGroup[] },
  { feedId: string }
>;

// Finds what there is to follow at the address and keeps it as a feed: the
// feed there, the feed the page there names, or, once the reader has chosen
// which links of the page are its articles, the page itself.
// Its articles are stored by the queue's consumer (fetchFeed), like every
// later fetch.
export async function registerFeed({ deps, input }: Args): Promise<Result> {
  const given = normalizeFeedUrl(input.url);
  if (given == null) {
    return { ok: false, failure: { kind: "invalidUrl" } };
  }
  let found: { url: string; linkPattern: string | null; feed: FetchedFeed };
  if (input.linkPattern == null) {
    const result = await deps.feedSource.find({ url: given });
    if (result.kind === "unreachable") {
      return { ok: false, failure: { kind: "unreachable" } };
    }
    if (result.kind === "nothing") {
      return { ok: false, failure: { kind: "notFeed" } };
    }
    if (result.kind === "page") {
      return {
        ok: false,
        failure: { kind: "choosePage", groups: result.groups },
      };
    }
    found = { url: result.url, linkPattern: null, feed: result.feed };
  } else {
    const linkPattern = normalizeFeedLinkPattern(input.linkPattern);
    if (linkPattern == null) {
      return { ok: false, failure: { kind: "invalidUrl" } };
    }
    const result = await deps.feedSource.fetch({ url: given, linkPattern });
    if (!result.ok) {
      return { ok: false, failure: { kind: result.reason } };
    }
    found = { url: given, linkPattern, feed: result.feed };
  }
  const db = getPrisma();
  const registered = await db.feed.findUnique({
    where: { url: found.url },
    select: { id: true },
  });
  if (registered != null) {
    return { ok: false, failure: { kind: "alreadyRegistered" } };
  }
  const siteUrl =
    found.feed.siteUrl == null ? null : normalizeFeedUrl(found.feed.siteUrl);
  // A feed without an icon is still a feed.
  const iconUrl =
    siteUrl == null ? null : await deps.siteIconSource.find({ siteUrl });
  const last = await db.feed.aggregate({
    where: { folderId: null },
    _max: { position: true },
  });
  const feed = await db.feed.create({
    data: {
      url: found.url,
      linkPattern: found.linkPattern,
      title: feedTitle(found.feed.title),
      siteUrl,
      iconUrl,
      autoTranslate: input.autoTranslate,
      autoSummarize: input.autoSummarize,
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
