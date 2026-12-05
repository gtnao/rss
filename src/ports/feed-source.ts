export type FetchedFeed = {
  title: string;
  siteUrl: string | null;
  items: FetchedFeedItem[];
};

export type FetchedFeedItem = {
  url: string;
  title: string;
  content: string | null;
  publishedAt: Date | null;
};

export type FeedSourceResult =
  | { ok: true; feed: FetchedFeed }
  | { ok: false; reason: "unreachable" | "notFeed" };

export interface FeedSource {
  fetch(args: { url: string }): Promise<FeedSourceResult>;
}
