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

// Links of a page that could be followed as its list of articles: those whose
// addresses have the shape of the pattern, such as https://example.com/blog/*.
export type FeedLinkGroup = {
  pattern: string;
  links: { url: string; title: string }[];
};

export type FoundFeed =
  // A feed, at the address given or at one the page there names.
  | { kind: "feed"; url: string; feed: FetchedFeed }
  // A page without a feed, with the lists of links it could be followed by,
  // the likeliest first.
  | { kind: "page"; groups: FeedLinkGroup[] }
  | { kind: "unreachable" }
  // Neither a feed nor a page with a list of links.
  | { kind: "nothing" };

export interface FeedSource {
  // Reads a feed. With a link pattern the address is not a feed's but a
  // page's, read as one: its links of that shape are the items, in the order
  // of the page, without dates or content.
  fetch(args: {
    url: string;
    linkPattern: string | null;
  }): Promise<FeedSourceResult>;
  // What there is to follow at an address a reader gives: it need not be the
  // feed's own.
  find(args: { url: string }): Promise<FoundFeed>;
}
