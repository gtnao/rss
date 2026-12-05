import { htmlToMarkdown, markdownToHtml } from "@/lib/html-markdown";
import {
  htmlToText,
  textToHtml,
  translatableHtml,
} from "@/lib/translatable-html";
import type { ArticleContentStore } from "@/ports/article-content-store";
import type { Translator } from "@/ports/translator";
import { getPrisma } from "@/prisma/client";
import type { UsecaseResult } from "@/usecases/_helpers/result";

type Args = {
  deps: { articleContentStore: ArticleContentStore; translator: Translator };
  input: { articleId: string; language: string };
};

type Result = UsecaseResult<
  { kind: "notFound" } | { kind: "noContent" } | { kind: "unavailable" }
>;

// Puts the article's title and content into the language. Running it again
// translates again and writes over what was there.
export async function translateArticle({ deps, input }: Args): Promise<Result> {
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
  // Translators keep HTML's markup, not Markdown's.
  const body = translatableHtml(markdownToHtml(content));
  const translated = await deps.translator.translate({
    htmls: [textToHtml(article.title), ...body.segments],
    language: input.language,
  });
  if (translated == null) {
    return { ok: false, failure: { kind: "unavailable" } };
  }
  const [title = "", ...segments] = translated;
  await deps.articleContentStore.putTranslation({
    articleId: article.id,
    markdown: htmlToMarkdown(body.assemble(segments).innerHTML),
  });
  // After the text: an article with a translation has its translated text.
  const data = { title: htmlToText(title) || article.title };
  await db.articleTranslation.upsert({
    where: { articleId: article.id },
    create: { articleId: article.id, ...data },
    update: data,
  });
  return { ok: true };
}
