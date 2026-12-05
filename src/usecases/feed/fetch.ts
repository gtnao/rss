import { v7 as uuidv7 } from "uuid";
import {
  articleExcerpt,
  articleTitle,
  normalizeArticleUrl,
} from "@/domain/article";
import { normalizeFeedUrl } from "@/domain/feed";
import { isMuted } from "@/domain/mute";
import type { ArticleFetchQueue } from "@/ports/article-fetch-queue";
import type { FeedSource, FetchedFeedItem } from "@/ports/feed-source";
import type { SiteIconSource } from "@/ports/site-icon-source";
import { getPrisma } from "@/prisma/client";
import type { UsecaseResult } from "@/usecases/_helpers/result";

type Args = {
  deps: {
    feedSource: FeedSource;
    articleFetchQueue: ArticleFetchQueue;
    siteIconSource: SiteIconSource;
  };
  // older: instead of the feed's newest entries, the next ones down its list
  // that it has not been taken from yet.
  // itemLimit: how many entries one fetch takes, which bounds the work it
  // can cause: a feed is free to list any number.
  input: {
    feedId: string;
    older?: boolean;
    itemLimit: number;
    // Articles with one of these words are not taken.
    mutedKeywords: string[];
    // Nor are those from before this time, which are no longer kept. Null
    // takes them however old.
    notBefore: Date | null;
  };
};

type Result = UsecaseResult<
  { kind: "notFound" } | { kind: "unreachable" } | { kind: "notFeed" },
  { addedArticleCount: number }
>;

// D1 has no transactions, so every step only adds what is missing: running
// this again after a failure part way through ends in the same state.
export async function fetchFeed({ deps, input }: Args): Promise<Result> {
  const db = getPrisma();
  const feed = await db.feed.findUnique({
    where: { id: input.feedId },
    select: {
      id: true,
      url: true,
      linkPattern: true,
      siteUrl: true,
      iconUrl: true,
    },
  });
  if (feed == null) {
    return { ok: false, failure: { kind: "notFound" } };
  }
  const fetched = await deps.feedSource.fetch({
    url: feed.url,
    linkPattern: feed.linkPattern,
  });
  if (!fetched.ok) {
    await db.feed.update({
      where: { id: feed.id },
      data: { fetchFailure: fetched.reason },
    });
    return { ok: false, failure: { kind: fetched.reason } };
  }
  const limit = input.itemLimit;
  const listedItems = distinctItems(fetched.feed.items);
  const items = input.older
    ? await untakenItems(feed.id, listedItems, limit)
    : listedItems.slice(0, limit);
  const foundAt = Date.now();

  const known = await db.article.findMany({
    where: { url: { in: items.map((item) => item.url) } },
    select: { id: true, url: true },
  });
  const articleIdByUrl = new Map(known.map(({ url, id }) => [url, id]));
  const added = items
    .filter(
      (item) =>
        !articleIdByUrl.has(item.url) &&
        !isMuted(item, input.mutedKeywords) &&
        (input.notBefore == null ||
          item.publishedAt == null ||
          item.publishedAt >= input.notBefore),
    )
    .map((item, index) => ({
      ...item,
      id: uuidv7(),
      // A page that lists articles gives them no dates. Until an article's
      // own page tells when it is from, it is from when it was found, in
      // the order of the list: the newest first.
      publishedAt:
        item.publishedAt ??
        (feed.linkPattern == null ? null : new Date(foundAt - index * 1000)),
    }));

  // The jobs go first: a failure after this leaves jobs for articles that were
  // never stored, which are retried and then dropped. The other order could
  // leave an article whose content nothing would ever fetch.
  await deps.articleFetchQueue.enqueue({
    jobs: added.map((article) => ({ articleId: article.id })),
  });
  if (added.length > 0) {
    await db.article.createMany({
      data: added.map((article) => ({
        id: article.id,
        url: article.url,
        title: articleTitle(article.title),
        excerpt:
          article.content == null ? null : articleExcerpt(article.content),
        publishedAt: article.publishedAt,
      })),
    });
  }
  for (const article of added) {
    articleIdByUrl.set(article.url, article.id);
  }

  const articleIds = [...articleIdByUrl.values()];
  const listed = await db.feedEntry.findMany({
    where: { feedId: feed.id, articleId: { in: articleIds } },
    select: { articleId: true },
  });
  const listedArticleIds = new Set(listed.map((entry) => entry.articleId));
  const missing = articleIds.filter((id) => !listedArticleIds.has(id));
  if (missing.length > 0) {
    await db.feedEntry.createMany({
      data: missing.map((articleId) => ({ feedId: feed.id, articleId })),
    });
  }
  // Last: a feed read as of a time has all it listed then.
  // A feed followed without being read first (from a list of subscriptions)
  // has its site and picture found now.
  const siteUrl =
    feed.siteUrl ??
    (fetched.feed.siteUrl == null
      ? null
      : normalizeFeedUrl(fetched.feed.siteUrl));
  const iconUrl =
    feed.iconUrl ??
    (siteUrl == null ? null : await deps.siteIconSource.find({ siteUrl }));
  await db.feed.update({
    where: { id: feed.id },
    data: { fetchedAt: new Date(), fetchFailure: null, siteUrl, iconUrl },
  });
  return { ok: true, addedArticleCount: added.length };
}

// How far down a feed's list older entries are looked for.
const scannedItemLimit = 500;

// The first entries down the list that the feed has no article for yet, as
// many as one fetch takes. Asked a fetch's worth at a time: D1 takes a
// hundred values in one query.
async function untakenItems(
  feedId: string,
  items: FetchedFeedItem[],
  limit: number,
): Promise<FetchedFeedItem[]> {
  const db = getPrisma();
  const untaken: FetchedFeedItem[] = [];
  for (
    let start = 0;
    start < Math.min(items.length, scannedItemLimit) && untaken.length < limit;
    start += limit
  ) {
    const batch = items.slice(start, start + limit);
    const taken = await db.feedEntry.findMany({
      where: {
        feedId,
        article: { url: { in: batch.map((item) => item.url) } },
      },
      select: { article: { select: { url: true } } },
    });
    const takenUrls = new Set(taken.map((entry) => entry.article.url));
    untaken.push(...batch.filter((item) => !takenUrls.has(item.url)));
  }
  return untaken.slice(0, limit);
}

function distinctItems(items: FetchedFeedItem[]): FetchedFeedItem[] {
  const byUrl = new Map<string, FetchedFeedItem>();
  for (const item of items) {
    const url = normalizeArticleUrl(item.url);
    if (url != null && !byUrl.has(url)) {
      byUrl.set(url, { ...item, url });
    }
  }
  return [...byUrl.values()];
}
