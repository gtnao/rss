import { getArticleContentStore } from "@/di/article-content-store";
import { chatLookupLength } from "@/domain/chat";
import type { ChatTools } from "@/ports/chat-responder";
import { getPrisma } from "@/prisma/client";
import { findArticle, searchArticles } from "@/queries/article";

const searchLimit = 12;

// What the assistant may look up: the reader's articles, as the app itself
// reads them.
export function chatTools(): ChatTools {
  const db = getPrisma();
  return {
    searchArticles: ({ query }) =>
      searchArticles(db, { query, limit: searchLimit }),
    async getArticle({ articleId }) {
      const article = await findArticle(db, { id: articleId });
      if (article == null) {
        return null;
      }
      const content = await getArticleContentStore().get({
        articleId: article.id,
      });
      return {
        title: article.title,
        url: article.url,
        content: content?.slice(0, chatLookupLength.max) ?? null,
      };
    },
  };
}
