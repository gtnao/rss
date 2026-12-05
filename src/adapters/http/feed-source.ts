import { parseHTML } from "linkedom";
import { readText } from "@/adapters/http/read-text";
import { parseFeed } from "@/lib/feed-parser";
import { pageLinkGroups, pageLinksMatching } from "@/lib/page-links";
import type { FeedSource, FetchedFeed } from "@/ports/feed-source";

type Config = { timeoutMs: number; maxBytes: number };

const feedTypes =
  "application/rss+xml, application/atom+xml, application/xml, text/xml";

// Where sites that do not name their feed usually keep it.
const usualFeedPaths = [
  "feed",
  "feed.xml",
  "rss",
  "rss.xml",
  "atom.xml",
  "index.xml",
];

export function createHttpFeedSource(config: Config): FeedSource {
  const read = (url: string, accept: string) =>
    readText(url, { ...config, accept });
  const readFeed = async (url: string): Promise<FetchedFeed | null> => {
    const body = await read(url, feedTypes);
    return body == null ? null : feedOf(body, url);
  };
  return {
    async fetch({ url, linkPattern }) {
      const body = await read(
        url,
        linkPattern == null ? feedTypes : "text/html, application/xhtml+xml",
      );
      if (body == null) {
        return { ok: false, reason: "unreachable" };
      }
      if (linkPattern == null) {
        const feed = feedOf(body, url);
        return feed == null
          ? { ok: false, reason: "notFeed" }
          : { ok: true, feed };
      }
      const links = pageLinksMatching({
        html: body,
        url,
        pattern: linkPattern,
      });
      // A page that no longer has the links it was followed for.
      if (links.length === 0) {
        return { ok: false, reason: "notFeed" };
      }
      return {
        ok: true,
        feed: {
          title: pageTitle(body) ?? url,
          siteUrl: url,
          items: links.map((link) => ({
            ...link,
            content: null,
            publishedAt: null,
          })),
        },
      };
    },

    async find({ url }) {
      const body = await read(url, `${feedTypes}, text/html`);
      if (body == null) {
        return { kind: "unreachable" };
      }
      const own = feedOf(body, url);
      if (own != null) {
        return { kind: "feed", url, feed: own };
      }
      // The feeds the page names, then the usual places, each tried in turn
      // of likelihood but read at once.
      const named = namedFeedUrls(body, url);
      const usual = usualFeedPaths.flatMap((path) => [
        new URL(`/${path}`, url).href,
        new URL(path, url.endsWith("/") ? url : `${url}/`).href,
      ]);
      const candidates = [...new Set([...named, ...usual])].filter(
        (candidate) => candidate !== url,
      );
      const feeds = await Promise.all(
        candidates.map(async (candidate) => ({
          url: candidate,
          feed: await readFeed(candidate),
        })),
      );
      for (const found of feeds) {
        if (found.feed != null) {
          return { kind: "feed", url: found.url, feed: found.feed };
        }
      }
      const groups = pageLinkGroups({ html: body, url });
      return groups.length === 0
        ? { kind: "nothing" }
        : { kind: "page", groups };
    },
  };
}

function feedOf(body: string, url: string): FetchedFeed | null {
  const parsed = parseFeed(body);
  if (parsed == null) {
    return null;
  }
  return {
    title: parsed.title ?? url,
    siteUrl: parsed.link,
    items: parsed.items.flatMap((item) =>
      item.link == null
        ? []
        : [
            {
              url: item.link,
              title: item.title ?? item.link,
              content: item.content,
              publishedAt: item.published,
            },
          ],
    ),
  };
}

// The feeds a page says it has, in its head.
function namedFeedUrls(html: string, url: string): string[] {
  const page = parseHTML(html).document;
  const links = page.querySelectorAll(
    'link[rel~="alternate"][type="application/rss+xml"], link[rel~="alternate"][type="application/atom+xml"]',
  );
  return [...links].flatMap((link) => {
    const feed = URL.parse(link.getAttribute("href") ?? "", url);
    return feed?.protocol === "https:" || feed?.protocol === "http:"
      ? [feed.href]
      : [];
  });
}

function pageTitle(html: string): string | null {
  const title = parseHTML(html)
    .document.querySelector("title")
    ?.textContent?.replace(/\s+/g, " ")
    .trim();
  return title == null || title === "" ? null : title;
}
