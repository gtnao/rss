import type { ArticleContentStore } from "@/ports/article-content-store";

type Config = { bucket: R2Bucket };

export function createR2ArticleContentStore(
  config: Config,
): ArticleContentStore {
  return {
    async put({ articleId, markdown }) {
      await config.bucket.put(key(articleId), markdown, {
        httpMetadata: { contentType: "text/markdown; charset=utf-8" },
      });
    },
    async get({ articleId }) {
      const object = await config.bucket.get(key(articleId));
      return object == null ? null : await object.text();
    },
  };
}

function key(articleId: string) {
  return `articles/${articleId}/content.md`;
}
