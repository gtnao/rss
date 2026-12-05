import type { FeedFetchQueue } from "@/ports/feed-fetch-queue";
import { getPrisma } from "@/prisma/client";
import type { UsecaseResult } from "@/usecases/_helpers/result";

type Args = {
  deps: { feedFetchQueue: FeedFetchQueue };
  // older: to take the next entries the feed lists that were not taken yet,
  // which a fetch otherwise leaves, taking only the newest.
  input: { feedId: string; older: boolean };
};

type Result = UsecaseResult<{ kind: "notFound" }>;

// Has the feed fetched now, without waiting for the schedule: a paused feed
// too, since this is asked for.
export async function refreshFeed({ deps, input }: Args): Promise<Result> {
  const feed = await getPrisma().feed.findUnique({
    where: { id: input.feedId },
    select: { id: true },
  });
  if (feed == null) {
    return { ok: false, failure: { kind: "notFound" } };
  }
  await deps.feedFetchQueue.enqueue({
    jobs: [{ feedId: feed.id, older: input.older }],
  });
  return { ok: true };
}
