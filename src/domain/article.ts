import normalizeUrl from "normalize-url";
import { parseHttpUrl } from "@/lib/url";

export const articleTitleLength = { max: 500 };
export const articleExcerptLength = { max: 200 };

// The URL is what tells two articles apart, so the same page has to come out
// the same however it was linked: without what trackers add, and without the
// fragment.
export function normalizeArticleUrl(value: string): string | null {
  const url = parseHttpUrl(value.trim());
  if (url == null) {
    return null;
  }
  return normalizeUrl(url.href, {
    stripHash: true,
    stripWWW: false,
    removeQueryParameters: [
      /^utm_\w+/i,
      "fbclid",
      "gclid",
      "mc_cid",
      "mc_eid",
      "msclkid",
    ],
  });
}

// What an article is called until its page has been read: its address, as
// it is said aloud.
export function articleTitleFromUrl(url: string): string {
  return articleTitle(url.replace(/^https?:\/\//, "").replace(/\/$/, ""));
}

export const articleUrlLength = { max: 2000 };

export function articleTitle(value: string): string {
  return value.trim().slice(0, articleTitleLength.max);
}

export function articleExcerpt(html: string): string | null {
  const text = html
    .replace(/<[^>]*>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return text === "" ? null : text.slice(0, articleExcerptLength.max);
}
