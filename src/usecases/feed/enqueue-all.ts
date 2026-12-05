import { isFeedDue } from "@/domain/feed-schedule";
import type { FeedFetchQueue } from "@/ports/feed-fetch-queue";
import { getPrisma } from "@/prisma/client";
import type { UsecaseResult } from "@/usecases/_helpers/result";

type Args = {
  deps: { feedFetchQueue: FeedFetchQueue };
  input: {
    // The interval of the feeds that have none of their own: only the feeds
    // due by theirs are fetched. Null has every one fetched.
    defaultIntervalMinutes: number | null;
    now: Date;
  };
};

type Result = UsecaseResult<never, { feedCount: number }>;

// Has the feeds fetched, but for those paused.
export async function enqueueFeeds({ deps, input }: Args): Promise<Result> {
  const { defaultIntervalMinutes } = input;
  const feeds = (
    await getPrisma().feed.findMany({
      where: { pausedAt: null },
      select: { id: true, fetchedAt: true, fetchIntervalMinutes: true },
      orderBy: { id: "asc" },
    })
  ).filter(
    (feed) =>
      defaultIntervalMinutes == null ||
      isFeedDue(feed, input.now, defaultIntervalMinutes),
  );
  await deps.feedFetchQueue.enqueue({
    jobs: feeds.map((feed) => ({ feedId: feed.id })),
  });
  return { ok: true, feedCount: feeds.length };
}
