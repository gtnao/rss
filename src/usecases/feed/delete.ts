import type { ArticleContentStore } from "@/ports/article-content-store";
import { getPrisma } from "@/prisma/client";
import type { UsecaseResult } from "@/usecases/_helpers/result";

type Args = {
  deps: { articleContentStore: ArticleContentStore };
  input: { feedId: string };
};

type Result = UsecaseResult<
  { kind: "notFound" },
  { deletedArticleCount: number }
>;

// Removes the feed and the articles only it listed. An article another feed
// lists too stays, and so does one the reader marked (a favorite, one to
// read later, or one clipped): those were chosen, not just collected.
//
// D1 has no transactions, so the feed goes last: a failure part way through
// leaves the feed, and running this again removes the rest.
export async function deleteFeed({ deps, input }: Args): Promise<Result> {
  const db = getPrisma();
  const feed = await db.feed.findUnique({
    where: { id: input.feedId },
    select: { id: true },
  });
  if (feed == null) {
    return { ok: false, failure: { kind: "notFound" } };
  }
  const articles = await db.article.findMany({
    where: {
      entries: { some: { feedId: feed.id }, every: { feedId: feed.id } },
      favorite: { is: null },
      readLater: { is: null },
      clip: { is: null },
      highlights: { none: {} },
    },
    select: { id: true },
  });
  const articleIds = articles.map((article) => article.id);
  // Before the articles: what is kept of an article is found by its id.
  await deps.articleContentStore.delete({ articleIds });
  await db.article.deleteMany({ where: { id: { in: articleIds } } });
  await db.feed.delete({ where: { id: feed.id } });
  return { ok: true, deletedArticleCount: articleIds.length };
}
