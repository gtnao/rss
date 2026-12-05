import type { Database } from "@/prisma/client";

const commentSelect = {
  select: { id: true, text: true, createdAt: true },
  orderBy: { id: "asc" },
} as const;

// The highlights of an article, in the order they were made, each with the
// comments on it.
export async function listArticleHighlights(
  db: Database,
  input: { articleId: string },
) {
  return db.articleHighlight.findMany({
    where: { articleId: input.articleId },
    select: { id: true, text: true, comments: commentSelect },
    orderBy: { id: "asc" },
  });
}

// Every article with highlights, the one marked latest first, each with its
// highlights in the order they were made.
export async function listHighlightedArticles(db: Database) {
  const highlights = await db.articleHighlight.findMany({
    select: {
      id: true,
      text: true,
      comments: commentSelect,
      article: {
        select: {
          id: true,
          title: true,
          url: true,
          translation: { select: { title: true } },
        },
      },
    },
    orderBy: { id: "desc" },
    take: 1_000,
  });
  const articles = new Map<
    string,
    {
      id: string;
      title: string;
      url: string;
      highlights: {
        id: string;
        text: string;
        comments: { id: string; text: string; createdAt: Date }[];
      }[];
    }
  >();
  for (const { article, ...highlight } of highlights) {
    const kept = articles.get(article.id) ?? {
      id: article.id,
      title: article.translation?.title ?? article.title,
      url: article.url,
      highlights: [],
    };
    kept.highlights.unshift(highlight);
    articles.set(article.id, kept);
  }
  return [...articles.values()];
}
