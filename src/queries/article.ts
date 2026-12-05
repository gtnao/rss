import type { Database } from "@/prisma/client";

const pageSize = 100;

// The feed an article is shown as coming from: the first that listed it.
const feedSelect = { id: true, title: true, iconUrl: true } as const;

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
      imageUrl: true,
      publishedAt: true,
      entries: { select: { feed: { select: feedSelect } }, take: 1 },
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
      imageUrl: true,
      publishedAt: true,
      createdAt: true,
      entries: { select: { feed: { select: feedSelect } }, take: 1 },
    },
  });
}
