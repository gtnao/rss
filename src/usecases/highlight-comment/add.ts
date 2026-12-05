import { highlightCommentLength } from "@/domain/highlight";
import { getPrisma } from "@/prisma/client";
import type { UsecaseResult } from "@/usecases/_helpers/result";

type Args = { input: { highlightId: string; text: string } };

type Result = UsecaseResult<
  { kind: "notFound" } | { kind: "empty" },
  { commentId: string }
>;

// Writes a comment on a marked passage, after those there are.
export async function addHighlightComment({ input }: Args): Promise<Result> {
  const text = input.text.trim().slice(0, highlightCommentLength.max);
  if (text === "") {
    return { ok: false, failure: { kind: "empty" } };
  }
  const db = getPrisma();
  const highlight = await db.articleHighlight.findUnique({
    where: { id: input.highlightId },
    select: { id: true },
  });
  if (highlight == null) {
    return { ok: false, failure: { kind: "notFound" } };
  }
  const comment = await db.highlightComment.create({
    data: { highlightId: highlight.id, text },
    select: { id: true },
  });
  return { ok: true, commentId: comment.id };
}
