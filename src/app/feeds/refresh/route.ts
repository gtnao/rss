import { getFeedFetchQueue } from "@/di/feed-fetch-queue";
import { enqueueFeeds } from "@/usecases/feed/enqueue-all";

// Has every feed fetched now, as the schedule would.
export async function action() {
  const result = await enqueueFeeds({
    deps: { feedFetchQueue: getFeedFetchQueue() },
    input: { defaultIntervalMinutes: null, now: new Date() },
  });
  return { ok: true as const, feedCount: result.ok ? result.feedCount : 0 };
}
