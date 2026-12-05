import { highlightNoteLength, highlightTextLength } from "@/domain/highlight";
import { getPrisma } from "@/prisma/client";
import type { UsecaseResult } from "@/usecases/_helpers/result";

type Args = {
  // The passage marked, which is empty for a note on the article, and what
  // is noted of it.
  input: { articleId: string; text: string; note: string };
};

type Result = UsecaseResult<
  { kind: "notFound" } | { kind: "empty" },
  { highlightId: string }
>;

// Marks a passage of the article, or notes something of the article.
export async function addHighlight({ input }: Args): Promise<Result> {
  const text = input.text.trim().slice(0, highlightTextLength.max);
  const note = input.note.trim().slice(0, highlightNoteLength.max);
  if (text === "" && note === "") {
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
  const highlight = await db.articleHighlight.create({
    data: { articleId: article.id, text, note },
    select: { id: true },
  });
  return { ok: true, highlightId: highlight.id };
}
