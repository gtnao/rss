import type { Database } from "@/prisma/client";

const pageSize = 100;

export async function listArticles(db: Database, input: { feedId?: string }) {
  return db.article.findMany({
    where:
      input.feedId == null
        ? {}
        : { entries: { some: { feedId: input.feedId } } },
    select: {
      id: true,
      url: true,
      title: true,
      excerpt: true,
      publishedAt: true,
    },
    orderBy: [{ publishedAt: { sort: "desc", nulls: "last" } }, { id: "desc" }],
    take: pageSize,
  });
}

export async function findArticle(db: Database, input: { id: string }) {
  return db.article.findUnique({
    where: { id: input.id },
    select: {
      id: true,
      url: true,
      title: true,
      publishedAt: true,
      createdAt: true,
    },
  });
}
