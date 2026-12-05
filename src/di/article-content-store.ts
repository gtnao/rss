import { env } from "cloudflare:workers";
import { createR2ArticleContentStore } from "@/adapters/r2/article-content-store";
import type { ArticleContentStore } from "@/ports/article-content-store";

export function getArticleContentStore(): ArticleContentStore {
  articleContentStore ??= createR2ArticleContentStore({ bucket: env.BUCKET });
  return articleContentStore;
}

let articleContentStore: ArticleContentStore | undefined;
