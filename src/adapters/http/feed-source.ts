import { parseFeed } from "@/lib/feed-parser";
import type { FeedSource, FeedSourceResult } from "@/ports/feed-source";

type Config = { timeoutMs: number; maxBytes: number };

export function createHttpFeedSource(config: Config): FeedSource {
  return {
    async fetch({ url }): Promise<FeedSourceResult> {
      const body = await read(url, config);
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

// Stops at maxBytes instead of trusting Content-Length, which a server is free
// to leave out or get wrong.
async function read(url: string, config: Config): Promise<string | null> {
  try {
    const response = await fetch(url, {
      headers: {
        accept:
          "application/rss+xml, application/atom+xml, application/xml, text/xml",
      },
      signal: AbortSignal.timeout(config.timeoutMs),
    });
    if (!response.ok || response.body == null) {
      return null;
    }
    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let text = "";
    let size = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) {
        break;
      }
      size += value.byteLength;
      if (size > config.maxBytes) {
        await reader.cancel();
        return null;
      }
      text += decoder.decode(value, { stream: true });
    }
    return text + decoder.decode();
  } catch {
    return null;
  }
}
