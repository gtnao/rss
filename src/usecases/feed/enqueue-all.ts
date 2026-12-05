import type { FeedFetchQueue } from "@/ports/feed-fetch-queue";
import { getPrisma } from "@/prisma/client";
import type { UsecaseResult } from "@/usecases/_helpers/result";

type Args = {
  deps: { feedFetchQueue: FeedFetchQueue };
  input: {
    // Leaves out the feeds fetched since. Null has every one fetched.
    notFetchedSince: Date | null;
  };
};

type Result = UsecaseResult<never, { feedCount: number }>;

// Has every feed fetched, but for those paused.
export async function enqueueFeeds({ deps, input }: Args): Promise<Result> {
  const feeds = await getPrisma().feed.findMany({
    where: {
      pausedAt: null,
      ...(input.notFetchedSince == null
        ? {}
        : {
            OR: [
              { fetchedAt: null },
              { fetchedAt: { lt: input.notFetchedSince } },
            ],
          }),
    },
    select: { id: true },
    orderBy: { id: "asc" },
  });
  await deps.feedFetchQueue.enqueue({
    jobs: feeds.map((feed) => ({ feedId: feed.id })),
  });
  return { ok: true, feedCount: feeds.length };
}
