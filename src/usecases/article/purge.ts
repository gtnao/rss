import type { ArticleContentStore } from "@/ports/article-content-store";
import { getPrisma } from "@/prisma/client";
import type { UsecaseResult } from "@/usecases/_helpers/result";

// As many ids as one query names: D1 takes a hundred values.
const chunkSize = 90;

type Args = {
  deps: { articleContentStore: ArticleContentStore };
  input: {
    // Articles from before this time are dropped.
    before: Date;
    // Leaves the unread ones.
    keepUnread: boolean;
    // As many as are dropped in one run. Run again, it drops the next.
    limit: number;
  };
};

type Result = UsecaseResult<never, { deletedCount: number }>;

// Drops the articles no longer kept, with what they say. Those the reader
// marked as a favorite or for later, clipped, or marked a passage of, are
// kept for good.
export async function purgeArticles({ deps, input }: Args): Promise<Result> {
  const db = getPrisma();
  const articles = await db.article.findMany({
    where: {
      createdAt: { lt: input.before },
      OR: [{ publishedAt: null }, { publishedAt: { lt: input.before } }],
      favorite: { is: null },
      readLater: { is: null },
      clip: { is: null },
      highlights: { none: {} },
      ...(input.keepUnread ? { read: { isNot: null } } : {}),
    },
    select: { id: true },
    orderBy: { id: "asc" },
    take: input.limit,
  });
  const ids = articles.map((article) => article.id);
  for (let start = 0; start < ids.length; start += chunkSize) {
    const articleIds = ids.slice(start, start + chunkSize);
    // What they say first: an article that is gone leaves nothing behind.
    await deps.articleContentStore.delete({ articleIds });
    await db.article.deleteMany({ where: { id: { in: articleIds } } });
  }
  return { ok: true, deletedCount: ids.length };
}
