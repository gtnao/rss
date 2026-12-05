import { createHttpArticleSource } from "@/adapters/http/article-source";
import type { ArticleSource } from "@/ports/article-source";

export function getArticleSource(): ArticleSource {
  articleSource ??= createHttpArticleSource({
    timeoutMs: 10_000,
    maxBytes: 2_000_000,
  });
  return articleSource;
}

let articleSource: ArticleSource | undefined;
