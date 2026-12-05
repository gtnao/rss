import type { AiProvider } from "@/domain/ai-model";
import { isWrittenIn } from "@/domain/language";
import {
  type AutomationKind,
  automationDay,
  dailyLimitOf,
  type Settings,
} from "@/domain/settings";
import type { ArticleContentStore } from "@/ports/article-content-store";
import type { Summarizer } from "@/ports/summarizer";
import type { Translator } from "@/ports/translator";
import { getPrisma } from "@/prisma/client";
import type { UsecaseResult } from "@/usecases/_helpers/result";
import { summarizeArticle } from "./summarize";
import { translateArticle } from "./translate";

type Args = {
  deps: {
    articleContentStore: ArticleContentStore;
    summarizer: Summarizer;
    translator: Translator;
    aiProviders: AiProvider[];
    translationService: boolean;
  };
  input: {
    articleId: string;
    kind: AutomationKind;
    // The reader asked for it, for the articles a feed already has: it is
    // done whatever the feed is set to and outside the day's allowance.
    asked: boolean;
    // The reader's language, as in BCP 47: ja.
    language: string;
    // The zone the day's allowance is counted in.
    timeZone: string;
    settings: Settings;
  };
};

type Result = UsecaseResult<
  { kind: "unavailable" },
  {
    // done, or why it was left: the article is gone or has nothing to read,
    // no feed asks for it (any more), it is done already, it is in the
    // reader's language, or the day's allowance is used up.
    outcome:
      | "done"
      | "gone"
      | "notAsked"
      | "alreadyDone"
      | "ownLanguage"
      | "overLimit";
  }
>;

// Translates or summarizes an article that arrived in a feed set to have it
// done, without the reader asking: once, and only within the day's
// allowance. An attempt counts against the allowance whether or not it
// succeeds, so that a provider that keeps failing is not asked without end.
export async function automateArticle({ deps, input }: Args): Promise<Result> {
  const db = getPrisma();
  const flag = input.kind === "translate" ? "autoTranslate" : "autoSummarize";
  const article = await db.article.findUnique({
    where: { id: input.articleId },
    select: {
      id: true,
      translation: { select: { id: true } },
      summary: { select: { id: true } },
      _count: { select: { entries: { where: { feed: { [flag]: true } } } } },
    },
  });
  if (article == null) {
    return { ok: true, outcome: "gone" };
  }
  if (!input.asked && article._count.entries === 0) {
    return { ok: true, outcome: "notAsked" };
  }
  if (
    (input.kind === "translate" ? article.translation : article.summary) != null
  ) {
    return { ok: true, outcome: "alreadyDone" };
  }
  if (input.kind === "translate") {
    const content = await deps.articleContentStore.get({
      articleId: article.id,
    });
    if (content == null) {
      return { ok: true, outcome: "gone" };
    }
    if (isWrittenIn(content, input.language)) {
      return { ok: true, outcome: "ownLanguage" };
    }
  }

  if (!input.asked) {
    const key = {
      day: automationDay(new Date(), input.timeZone),
      kind: input.kind,
    };
    const used = await db.automationUsage.findUnique({
      where: { day_kind: key },
      select: { count: true },
    });
    if ((used?.count ?? 0) >= dailyLimitOf(input.settings, input.kind)) {
      return { ok: true, outcome: "overLimit" };
    }
    await db.automationUsage.upsert({
      where: { day_kind: key },
      create: { ...key, count: 1 },
      update: { count: { increment: 1 } },
    });
  }

  const done =
    input.kind === "translate"
      ? await translateArticle({
          deps,
          input: {
            articleId: article.id,
            language: input.language,
            automatic: !input.asked,
            settings: input.settings,
          },
        })
      : await summarizeArticle({
          deps,
          input: {
            articleId: article.id,
            language: input.language,
            automatic: !input.asked,
            settings: input.settings,
          },
        });
  if (done.ok) {
    return { ok: true, outcome: "done" };
  }
  return done.failure.kind === "unavailable"
    ? { ok: false, failure: { kind: "unavailable" } }
    : { ok: true, outcome: "gone" };
}
