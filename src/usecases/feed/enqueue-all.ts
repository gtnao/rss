import type { FeedFetchQueue } from "@/ports/feed-fetch-queue";
import { getPrisma } from "@/prisma/client";
import type { UsecaseResult } from "@/usecases/_helpers/result";

type Args = { deps: { feedFetchQueue: FeedFetchQueue } };

type Result = UsecaseResult<never, { feedCount: number }>;

// Has every feed fetched, but for those paused.
export async function enqueueFeeds({ deps }: Args): Promise<Result> {
  const feeds = await getPrisma().feed.findMany({
    where: { pausedAt: null },
    select: { id: true },
    orderBy: { id: "asc" },
  });
  await deps.feedFetchQueue.enqueue({
    jobs: feeds.map((feed) => ({ feedId: feed.id })),
  });
  return { ok: true, feedCount: feeds.length };
}
