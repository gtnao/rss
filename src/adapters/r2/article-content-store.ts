import type { ArticleContentStore } from "@/ports/article-content-store";

type Config = { bucket: R2Bucket };

export function createR2ArticleContentStore(
  config: Config,
): ArticleContentStore {
  return {
    async put({ articleId, html }) {
      await config.bucket.put(`articles/${articleId}/content.html`, html, {
        httpMetadata: { contentType: "text/html; charset=utf-8" },
      });
    },
  };
}
