import { readText } from "@/adapters/http/read-text";
import { readableMarkdown } from "@/lib/readable-markdown";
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
      const markdown = readableMarkdown({ html, url });
      if (markdown == null) {
        return { ok: false, reason: "unreadable" };
      }
      return { ok: true, markdown };
    },
  };
}
