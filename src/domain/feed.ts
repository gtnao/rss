import { parseHttpUrl } from "@/lib/url";

export const feedUrlLength = { max: 2000 };
export const feedTitleLength = { max: 200 };
export const feedNameLength = { max: 200 };
export const feedLinkPatternLength = { max: 2000 };

// The shape of the addresses of a page's links that are followed, as the
// reader chose it: an address with * for the parts that differ.
export function normalizeFeedLinkPattern(value: string): string | null {
  const pattern = value.trim();
  return pattern.length <= feedLinkPatternLength.max &&
    pattern.includes("*") &&
    parseHttpUrl(pattern.replaceAll("*", "x")) != null
    ? pattern
    : null;
}

// Bounds the work one fetch can cause: a feed is free to list any number of
// items.
export const feedItemLimit = 50;

export function normalizeFeedUrl(value: string): string | null {
  return parseHttpUrl(value.trim())?.href ?? null;
}

export function feedTitle(value: string): string {
  return value.trim().slice(0, feedTitleLength.max);
}

// What a feed is called: by the reader's name for it where it has one.
export function feedLabel(feed: { name: string | null; title: string }) {
  return feed.name ?? feed.title;
}
