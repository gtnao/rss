import { getPrisma } from "@/prisma/client";
import type { UsecaseResult } from "@/usecases/_helpers/result";

// What a reader marks an article as, each on its own.
export type ArticleMark = "favorite" | "readLater";

type Args = {
  input: { articleId: string; mark: ArticleMark; marked: boolean };
};

type Result = UsecaseResult<{ kind: "notFound" }>;

// Puts the mark on the article or takes it off. Running it again leaves the
// article as it is.
export async function markArticle({ input }: Args): Promise<Result> {
  const db = getPrisma();
  const article = await db.article.findUnique({
    where: { id: input.articleId },
    select: { id: true },
  });
  if (article == null) {
    return { ok: false, failure: { kind: "notFound" } };
  }
  const where = { articleId: article.id };
  if (input.mark === "favorite") {
    await (input.marked
      ? db.articleFavorite.upsert({ where, create: where, update: {} })
      : db.articleFavorite.deleteMany({ where }));
  } else {
    await (input.marked
      ? db.articleReadLater.upsert({ where, create: where, update: {} })
      : db.articleReadLater.deleteMany({ where }));
  }
  return { ok: true };
}
