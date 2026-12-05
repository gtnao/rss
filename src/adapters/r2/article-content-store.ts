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
    async delete({ articleIds }) {
      const keys = articleIds.flatMap((id) => [
        contentKey(id),
        translationKey(id),
      ]);
      for (let start = 0; start < keys.length; start += maxDeletedKeys) {
        await config.bucket.delete(keys.slice(start, start + maxDeletedKeys));
      }
    },
  };
}

// As many as R2 deletes in one call.
const maxDeletedKeys = 1000;

function contentKey(articleId: string) {
  return `articles/${articleId}/content.md`;
}

function translationKey(articleId: string) {
  return `articles/${articleId}/translation.md`;
}
