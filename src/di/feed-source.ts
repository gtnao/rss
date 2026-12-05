import { createHttpFeedSource } from "@/adapters/http/feed-source";
import type { FeedSource } from "@/ports/feed-source";

export function getFeedSource(): FeedSource {
  feedSource ??= createHttpFeedSource({
    timeoutMs: 10_000,
    maxBytes: 2_000_000,
  });
  return feedSource;
}

let feedSource: FeedSource | undefined;
