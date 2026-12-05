import type { ArticleContentStore } from "@/ports/article-content-store";
import type { Summarizer } from "@/ports/summarizer";
import { getPrisma } from "@/prisma/client";
import type { UsecaseResult } from "@/usecases/_helpers/result";

type Args = {
  deps: { articleContentStore: ArticleContentStore; summarizer: Summarizer };
  input: { articleId: string; language: string };
};

type Result = UsecaseResult<
  { kind: "notFound" } | { kind: "noContent" } | { kind: "unavailable" }
>;

// Has the article's content summarized in the language. Running it again
// summarizes again and writes over what was there.
export async function summarizeArticle({ deps, input }: Args): Promise<Result> {
  const db = getPrisma();
  const article = await db.article.findUnique({
    where: { id: input.articleId },
    select: { id: true, title: true },
  });
  if (article == null) {
    return { ok: false, failure: { kind: "notFound" } };
  }
  const content = await deps.articleContentStore.get({
    articleId: article.id,
  });
  if (content == null) {
    return { ok: false, failure: { kind: "noContent" } };
  }
  const text = await deps.summarizer.summarize({
    title: article.title,
    markdown: content,
    language: input.language,
  });
  if (text == null) {
    return { ok: false, failure: { kind: "unavailable" } };
  }
  await db.articleSummary.upsert({
    where: { articleId: article.id },
    create: { articleId: article.id, text },
    update: { text },
  });
  return { ok: true };
}
