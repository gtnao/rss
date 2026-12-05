import type { ArticleContentStore } from "@/ports/article-content-store";

type Config = { bucket: R2Bucket };

export function createR2ArticleContentStore(
  config: Config,
): ArticleContentStore {
  async function put(key: string, markdown: string) {
    await config.bucket.put(key, markdown, {
      httpMetadata: { contentType: "text/markdown; charset=utf-8" },
    });
  }
  async function get(key: string) {
    const object = await config.bucket.get(key);
    return object == null ? null : await object.text();
  }
  return {
    put: ({ articleId, markdown }) => put(contentKey(articleId), markdown),
    get: ({ articleId }) => get(contentKey(articleId)),
    putTranslation: ({ articleId, markdown }) =>
      put(translationKey(articleId), markdown),
    getTranslation: ({ articleId }) => get(translationKey(articleId)),
  };
}

function contentKey(articleId: string) {
  return `articles/${articleId}/content.md`;
}

function translationKey(articleId: string) {
  return `articles/${articleId}/translation.md`;
}
