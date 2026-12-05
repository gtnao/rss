import type { FeedSource } from "@/ports/feed-source";

export function getFeedSource(): FeedSource {
  return {
    async fetch(args) {
      return (await source()).fetch(args);
    },
    async find(args) {
      return (await source()).find(args);
    },
  };
}

// Loaded when first asked: reading pages takes large libraries, and an
// instance of the Worker that reads none would pay for them as it starts.
async function source(): Promise<FeedSource> {
  feedSource ??= (
    await import("@/adapters/http/feed-source")
  ).createHttpFeedSource({ timeoutMs: 10_000, maxBytes: 2_000_000 });
  return feedSource;
}

let feedSource: FeedSource | undefined;
