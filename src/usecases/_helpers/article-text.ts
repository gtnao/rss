import type { ArticleContentStore } from "@/ports/article-content-store";
import type { Database } from "@/prisma/client";

// As much of what an article says as is kept to be searched.
const searchedLength = 200_000;

// Keeps what the article says where it is searched (the table
// article_texts): its title and text, with those of its translation and its
// summary. Done again whenever any of them changes; an article with no text
// yet is kept by its title. Failing here fails nothing else.
export async function indexArticleText(
  db: Database,
  store: ArticleContentStore,
  articleId: string,
): Promise<void> {
  try {
    const [article, text, translated] = await Promise.all([
      db.article.findUnique({
        where: { id: articleId },
        select: {
          title: true,
          translation: { select: { title: true } },
          summary: { select: { text: true } },
        },
      }),
      store.get({ articleId }),
      store.getTranslation({ articleId }),
    ]);
    if (article == null) {
      return;
    }
    const title = [article.title, article.translation?.title ?? ""].join("\n");
    const body = [text ?? "", translated ?? "", article.summary?.text ?? ""]
      .join("\n")
      .slice(0, searchedLength);
    await db.$transaction([
      db.$executeRaw`DELETE FROM article_texts WHERE article_id = ${articleId}`,
      db.$executeRaw`INSERT INTO article_texts (article_id, title, body) VALUES (${articleId}, ${title}, ${body})`,
    ]);
  } catch (error) {
    console.error("article text", articleId, error);
  }
}
