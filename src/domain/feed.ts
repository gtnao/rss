import { parseHttpUrl } from "@/lib/url";

export const feedUrlLength = { max: 2000 };
export const feedTitleLength = { max: 200 };
export const feedNameLength = { max: 200 };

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
