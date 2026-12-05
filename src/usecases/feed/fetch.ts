import {
  articleExcerpt,
  articleTitle,
  normalizeArticleUrl,
} from "@/domain/article";
import { feedItemLimit } from "@/domain/feed";
import { uuidv7 } from "@/lib/uuid";
import type { ArticleContentStore } from "@/ports/article-content-store";
import type { FeedSource, FetchedFeedItem } from "@/ports/feed-source";
import { getPrisma } from "@/prisma/client";
import type { UsecaseResult } from "@/usecases/_helpers/result";

type Args = {
  deps: { feedSource: FeedSource; articleContentStore: ArticleContentStore };
  input: { feedId: string };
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
    select: { id: true, url: true },
  });
  if (feed == null) {
    return { ok: false, failure: { kind: "notFound" } };
  }
  const fetched = await deps.feedSource.fetch({ url: feed.url });
  if (!fetched.ok) {
    return { ok: false, failure: { kind: fetched.reason } };
  }
  const items = distinctItems(fetched.feed.items);

  const known = await db.article.findMany({
    where: { url: { in: items.map((item) => item.url) } },
    select: { id: true, url: true },
  });
  const articleIdByUrl = new Map(known.map(({ url, id }) => [url, id]));
  const added = items
    .filter((item) => !articleIdByUrl.has(item.url))
    .map((item) => ({ ...item, id: uuidv7() }));

  // The content goes first: a row in articles says its content is in the
  // store. A failure after this leaves content without a row, which nothing
  // reads.
  for (const article of added) {
    if (article.content != null) {
      await deps.articleContentStore.put({
        articleId: article.id,
        html: article.content,
      });
    }
  }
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
  return { ok: true, addedArticleCount: added.length };
}

function distinctItems(items: FetchedFeedItem[]): FetchedFeedItem[] {
  const byUrl = new Map<string, FetchedFeedItem>();
  for (const item of items.slice(0, feedItemLimit)) {
    const url = normalizeArticleUrl(item.url);
    if (url != null && !byUrl.has(url)) {
      byUrl.set(url, { ...item, url });
    }
  }
  return [...byUrl.values()];
}
