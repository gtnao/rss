import { type AiProvider, resolveAiModel } from "@/domain/ai-model";
import type { Settings } from "@/domain/settings";
import type { ArticleContentStore } from "@/ports/article-content-store";
import type { Summarizer } from "@/ports/summarizer";
import { getPrisma } from "@/prisma/client";
import { indexArticleText } from "@/usecases/_helpers/article-text";
import type { UsecaseResult } from "@/usecases/_helpers/result";
import { recordUsage } from "@/usecases/_helpers/usage";

type Args = {
  deps: {
    articleContentStore: ArticleContentStore;
    summarizer: Summarizer;
    // The providers that can be asked here.
    aiProviders: AiProvider[];
  };
  input: {
    articleId: string;
    language: string;
    // Done without being asked for, not by the reader's hand.
    automatic: boolean;
    settings: Pick<Settings, "summaryModel" | "summaryInstructions">;
  };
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
  const { settings } = input;
  const model = resolveAiModel(settings.summaryModel, deps.aiProviders);
  if (model == null) {
    return { ok: false, failure: { kind: "unavailable" } };
  }
  const summary = await deps.summarizer.summarize({
    model,
    instructions: settings.summaryInstructions,
    title: article.title,
    markdown: content,
    language: input.language,
  });
  if (summary == null) {
    return { ok: false, failure: { kind: "unavailable" } };
  }
  const { text } = summary;
  await recordUsage({
    purpose: "summary",
    provider: model.provider,
    model: model.name,
    automatic: input.automatic,
    tokens: summary.usage,
  });
  await db.articleSummary.upsert({
    where: { articleId: article.id },
    create: { articleId: article.id, text },
    update: { text },
  });
  await indexArticleText(db, deps.articleContentStore, article.id);
  return { ok: true };
}
