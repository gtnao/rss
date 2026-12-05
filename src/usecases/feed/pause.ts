import { getPrisma } from "@/prisma/client";
import type { UsecaseResult } from "@/usecases/_helpers/result";

type Args = { input: { feedId: string; paused: boolean } };

type Result = UsecaseResult<{ kind: "notFound" }>;

// Stops the feed from being fetched on schedule, or lets it be again. A feed
// already so keeps the time it was paused at.
export async function pauseFeed({ input }: Args): Promise<Result> {
  const db = getPrisma();
  const feed = await db.feed.findUnique({
    where: { id: input.feedId },
    select: { id: true, pausedAt: true },
  });
  if (feed == null) {
    return { ok: false, failure: { kind: "notFound" } };
  }
  if ((feed.pausedAt != null) !== input.paused) {
    await db.feed.update({
      where: { id: feed.id },
      data: { pausedAt: input.paused ? new Date() : null },
    });
  }
  return { ok: true };
}
