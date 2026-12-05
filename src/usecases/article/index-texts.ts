import type { ArticleContentStore } from "@/ports/article-content-store";
import { getPrisma } from "@/prisma/client";
import { indexArticleText } from "@/usecases/_helpers/article-text";
import type { UsecaseResult } from "@/usecases/_helpers/result";

type Args = {
  deps: { articleContentStore: ArticleContentStore };
  // As many articles as are taken in one run.
  input: { limit: number };
};

type Result = UsecaseResult<never, { indexedCount: number }>;

// Catches up what is searched with the articles: keeps the text of those
// not kept yet, the newest first, and drops that of the articles that are
// gone. Run on schedule until there is nothing left to do.
export async function indexArticleTexts({
  deps,
  input,
}: Args): Promise<Result> {
  const db = getPrisma();
  await db.$executeRaw`DELETE FROM article_texts WHERE article_id NOT IN (SELECT id FROM articles)`;
  const missing = await db.$queryRaw<{ id: string }[]>`
    SELECT id FROM articles
    WHERE id NOT IN (SELECT article_id FROM article_texts)
    ORDER BY id DESC LIMIT ${input.limit}`;
  for (const { id } of missing) {
    await indexArticleText(db, deps.articleContentStore, id);
  }
  return { ok: true, indexedCount: missing.length };
}
