// How often a feed can be set to be fetched, in minutes. The schedule runs
// every half hour, so each is a multiple of that.
export const feedIntervals = [30, 60, 180, 360, 720, 1_440] as const;
export type FeedInterval = (typeof feedIntervals)[number];

// The schedule does not run to the second: a feed due within this many
// minutes of now counts as due.
const dueSlackMinutes = 10;

// Whether the schedule is to fetch the feed now.
export function isFeedDue(
  feed: { fetchedAt: Date | null; fetchIntervalMinutes: number | null },
  now: Date,
  defaultIntervalMinutes: number,
): boolean {
  const minutes = feed.fetchIntervalMinutes ?? defaultIntervalMinutes;
  return (
    feed.fetchedAt == null ||
    now.getTime() - feed.fetchedAt.getTime() >=
      (minutes - dueSlackMinutes) * 60_000
  );
}

// How long a feed must have been followed before how often it publishes
// says anything.
export const feedHistoryDays = 30;
const minHistoryDays = 14;

// The interval that suits how often the feed publishes: often enough to
// bring an article within a few hours of its appearing, and no oftener.
// Null while the feed has not been followed long enough to tell.
export function suggestedFeedInterval(feed: {
  followedDays: number;
  // The articles it published in the last feedHistoryDays.
  recentArticles: number;
}): FeedInterval | null {
  if (feed.followedDays < minHistoryDays) {
    return null;
  }
  const perDay =
    feed.recentArticles / Math.min(feed.followedDays, feedHistoryDays);
  if (perDay >= 6) {
    return 30;
  }
  if (perDay >= 2) {
    return 60;
  }
  if (perDay >= 0.5) {
    return 180;
  }
  if (perDay >= 0.15) {
    return 360;
  }
  return 1_440;
}
