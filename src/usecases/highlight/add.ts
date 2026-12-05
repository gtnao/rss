import { highlightTextLength } from "@/domain/highlight";
import { getPrisma } from "@/prisma/client";
import type { UsecaseResult } from "@/usecases/_helpers/result";

type Args = { input: { articleId: string; text: string } };

type Result = UsecaseResult<
  { kind: "notFound" } | { kind: "empty" },
  { highlightId: string }
>;

// Marks a passage of the article. Marking the same passage again gives the
// mark there is.
export async function addHighlight({ input }: Args): Promise<Result> {
  const text = input.text.trim().slice(0, highlightTextLength.max);
  if (text === "") {
    return { ok: false, failure: { kind: "empty" } };
  }
  const db = getPrisma();
  const article = await db.article.findUnique({
    where: { id: input.articleId },
    select: { id: true },
  });
  if (article == null) {
    return { ok: false, failure: { kind: "notFound" } };
  }
  const marked = await db.articleHighlight.findFirst({
    where: { articleId: article.id, text },
    select: { id: true },
  });
  const highlight =
    marked ??
    (await db.articleHighlight.create({
      data: { articleId: article.id, text },
      select: { id: true },
    }));
  return { ok: true, highlightId: highlight.id };
}
