import { getPrisma } from "@/prisma/client";
import type { UsecaseResult } from "@/usecases/_helpers/result";

type Args = { input: { commentId: string } };

type Result = UsecaseResult<never>;

// Removes a comment. One already gone stays gone.
export async function removeHighlightComment({ input }: Args): Promise<Result> {
  await getPrisma().highlightComment.deleteMany({
    where: { id: input.commentId },
  });
  return { ok: true };
}
