import type { ArticleSource } from "@/ports/article-source";

export function getArticleSource(): ArticleSource {
  return {
    async fetch(args) {
      return (await source()).fetch(args);
    },
  };
}

// Loaded when first asked: reading pages takes large libraries, and an
// instance of the Worker that reads none would pay for them as it starts.
async function source(): Promise<ArticleSource> {
  articleSource ??= (
    await import("@/adapters/http/article-source")
  ).createHttpArticleSource({ timeoutMs: 10_000, maxBytes: 2_000_000 });
  return articleSource;
}

let articleSource: ArticleSource | undefined;
