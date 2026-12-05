import type { ArticleContentStore } from "@/ports/article-content-store";
import { getPrisma } from "@/prisma/client";

type Args = {
  deps: { articleContentStore: ArticleContentStore };
  input: { articleId: string };
};

// Whether the article is still there afterwards.
type Result = { kept: boolean };

// Takes the clip off the article. An article a feed lists stays, as one
// collected; one no feed lists was there only as a clip and is removed, with
// what was kept of it. An article already gone is left so.
export async function unclipArticle({ deps, input }: Args): Promise<Result> {
  const db = getPrisma();
  const article = await db.article.findUnique({
    where: { id: input.articleId },
    select: { id: true, _count: { select: { entries: true } } },
  });
  if (article == null) {
    return { kept: false };
  }
  if (article._count.entries > 0) {
    await db.articleClip.deleteMany({ where: { articleId: article.id } });
    return { kept: true };
  }
  // Before the article: what is kept of an article is found by its id.
  await deps.articleContentStore.delete({ articleIds: [article.id] });
  await db.article.deleteMany({ where: { id: article.id } });
  return { kept: false };
}
