import { type AiProvider, resolveAiModel } from "@/domain/ai-model";
import type { Settings } from "@/domain/settings";
import { resolveTranslationEngine } from "@/domain/translation";
import type { ArticleContentStore } from "@/ports/article-content-store";
import type { Translator } from "@/ports/translator";
import { getPrisma } from "@/prisma/client";
import { indexArticleText } from "@/usecases/_helpers/article-text";
import type { UsecaseResult } from "@/usecases/_helpers/result";
import { recordUsage } from "@/usecases/_helpers/usage";

type Args = {
  deps: {
    articleContentStore: ArticleContentStore;
    translator: Translator;
    // The providers that can be asked here, and whether the translation
    // service can.
    aiProviders: AiProvider[];
    translationService: boolean;
  };
  input: {
    articleId: string;
    language: string;
    // Done without being asked for, not by the reader's hand.
    automatic: boolean;
    settings: Pick<Settings, "translationEngine" | "translationModel">;
  };
};

// The translation service the app asks when no model translates.
const translationService = "google";

type Result = UsecaseResult<
  { kind: "notFound" } | { kind: "noContent" } | { kind: "unavailable" }
>;

// Puts the article's title and content into the language. Running it again
// translates again and writes over what was there.
export async function translateArticle({ deps, input }: Args): Promise<Result> {
  const db = getPrisma();
  // The model that translates, or null where the service does.
  const engine = resolveTranslationEngine(input.settings.translationEngine, {
    service: deps.translationService,
    ai: deps.aiProviders.length > 0,
  });
  const model =
    engine === "ai"
      ? resolveAiModel(input.settings.translationModel, deps.aiProviders)
      : null;
  if (engine == null || (engine === "ai" && model == null)) {
    return { ok: false, failure: { kind: "unavailable" } };
  }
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
  // Loaded here, not with the file: turning text into markup and back takes
  // large libraries, and pages that translate nothing would pay for them.
  const { htmlToMarkdown, markdownToHtml } = await import(
    "@/lib/html-markdown"
  );
  const { htmlToText, textToHtml, translatableHtml } = await import(
    "@/lib/translatable-html"
  );
  // Translators keep HTML's markup, not Markdown's.
  const body = translatableHtml(markdownToHtml(content));
  const htmls = [textToHtml(article.title), ...body.segments];
  const translated = await deps.translator.translate({
    htmls,
    language: input.language,
    model,
  });
  if (translated == null) {
    return { ok: false, failure: { kind: "unavailable" } };
  }
  await recordUsage({
    purpose: "translation",
    provider: model?.provider ?? translationService,
    model: model?.name ?? "",
    ...(translated.usage == null ? {} : { tokens: translated.usage }),
    automatic: input.automatic,
    // What was sent, markup included, which is what the service charges by.
    characters: htmls.reduce((total, html) => total + html.length, 0),
  });
  const [title = "", ...segments] = translated.htmls;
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
  await indexArticleText(db, deps.articleContentStore, article.id);
  return { ok: true };
}
