import { getPrisma } from "@/prisma/client";
import type { UsecaseResult } from "@/usecases/_helpers/result";

type Args = { input: { articleId: string } };

type Result = UsecaseResult<{ kind: "notFound" }>;

// Records that the article's page was opened: one more view, and the article
// read from now on.
export async function openArticle({ input }: Args): Promise<Result> {
  const db = getPrisma();
  const article = await db.article.findUnique({
    where: { id: input.articleId },
    select: { id: true },
  });
  if (article == null) {
    return { ok: false, failure: { kind: "notFound" } };
  }
  const where = { articleId: article.id };
  await db.articleRead.upsert({ where, create: where, update: {} });
  await db.articleView.create({ data: where });
  return { ok: true };
}
