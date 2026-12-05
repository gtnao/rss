import { readText } from "@/adapters/http/read-text";
import { readablePage } from "@/lib/readable-markdown";
import { slideDeckPage } from "@/lib/slide-deck";
import type { ArticleSource } from "@/ports/article-source";

type Config = { timeoutMs: number; maxBytes: number };

export function createHttpArticleSource(config: Config): ArticleSource {
  return {
    async fetch({ url }) {
      const html = await readText(url, {
        ...config,
        accept: "text/html, application/xhtml+xml",
      });
      if (html == null) {
        return { ok: false, reason: "unreachable" };
      }
      // A slide deck is read as one: read as an article it is the page
      // around the deck.
      const page = slideDeckPage({ html, url }) ?? readablePage({ html, url });
      if (page == null) {
        return { ok: false, reason: "unreadable" };
      }
      return { ok: true, ...page };
    },
  };
}
