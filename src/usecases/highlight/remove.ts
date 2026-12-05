import { getPrisma } from "@/prisma/client";
import type { UsecaseResult } from "@/usecases/_helpers/result";

type Args = { input: { highlightId: string } };

type Result = UsecaseResult<never>;

// Removes a highlight, with the comments on it. One already gone stays gone.
export async function removeHighlight({ input }: Args): Promise<Result> {
  await getPrisma().articleHighlight.deleteMany({
    where: { id: input.highlightId },
  });
  return { ok: true };
}
