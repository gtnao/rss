import { readText } from "@/adapters/http/read-text";
import { parseFeed } from "@/lib/feed-parser";
import type { FeedSource, FeedSourceResult } from "@/ports/feed-source";

type Config = { timeoutMs: number; maxBytes: number };

export function createHttpFeedSource(config: Config): FeedSource {
  return {
    async fetch({ url }): Promise<FeedSourceResult> {
      const body = await readText(url, {
        ...config,
        accept:
          "application/rss+xml, application/atom+xml, application/xml, text/xml",
      });
      if (body == null) {
        return { ok: false, reason: "unreachable" };
      }
      const parsed = parseFeed(body);
      if (parsed == null) {
        return { ok: false, reason: "notFeed" };
      }
      return {
        ok: true,
        feed: {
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
        },
      };
    },
  };
}
