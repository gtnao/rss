import { type AiProvider, resolveAiModel } from "@/domain/ai-model";
import { digestArticleLimit, hourIn, withKnownLinks } from "@/domain/digest";
import { interestProfile } from "@/domain/interest";
import { automationDay, type Settings } from "@/domain/settings";
import { summaryLead } from "@/domain/summary";
import type { Summarizer } from "@/ports/summarizer";
import { getPrisma } from "@/prisma/client";
import type { UsecaseResult } from "@/usecases/_helpers/result";
import { recordUsage } from "@/usecases/_helpers/usage";

type Args = {
  deps: { summarizer: Summarizer; aiProviders: AiProvider[] };
  input: {
    now: Date;
    timeZone: string;
    language: string;
    // Writes it whatever the hour, and over the one written today.
    force: boolean;
    settings: Pick<
      Settings,
      "summaryModel" | "digestHour" | "interests" | "learnedInterests"
    >;
  };
};

type Result = UsecaseResult<
  | { kind: "unavailable" }
  // Not yet the hour, or written already today.
  | { kind: "notDue" }
  | { kind: "noArticles" },
  { day: string }
>;

const dayMs = 24 * 60 * 60 * 1_000;

// Writes the day's digest: what the feeds brought over the last day, told
// in brief. Written once a day, from the hour the reader set.
export async function writeDigest({ deps, input }: Args): Promise<Result> {
  const db = getPrisma();
  const day = automationDay(input.now, input.timeZone);
  if (!input.force) {
    if (hourIn(input.now, input.timeZone) < input.settings.digestHour) {
      return { ok: false, failure: { kind: "notDue" } };
    }
    const written = await db.digest.findUnique({
      where: { day },
      select: { id: true },
    });
    if (written != null) {
      return { ok: false, failure: { kind: "notDue" } };
    }
  }
  const model = resolveAiModel(input.settings.summaryModel, deps.aiProviders);
  if (model == null) {
    return { ok: false, failure: { kind: "unavailable" } };
  }
  const articles = await db.article.findMany({
    where: {
      createdAt: { gt: new Date(input.now.getTime() - dayMs) },
      // What a feed brought, not what the reader clipped themselves.
      entries: { some: {} },
    },
    select: {
      id: true,
      title: true,
      excerpt: true,
      summary: { select: { text: true } },
      translation: { select: { title: true } },
      recommendation: { select: { score: true } },
      entries: {
        select: { feed: { select: { title: true, name: true } } },
        take: 1,
      },
    },
    orderBy: [{ recommendation: { score: "desc" } }, { createdAt: "desc" }],
    take: digestArticleLimit,
  });
  if (articles.length === 0) {
    return { ok: false, failure: { kind: "noArticles" } };
  }
  const written = await deps.summarizer.digest({
    model,
    language: input.language,
    interests: interestProfile(input.settings),
    articles: articles.map((article) => {
      const feed = article.entries[0]?.feed;
      return {
        id: article.id,
        title: article.title,
        feed: feed == null ? null : (feed.name ?? feed.title),
        excerpt:
          (article.summary == null
            ? null
            : summaryLead(article.summary.text)) ?? article.excerpt,
      };
    }),
  });
  if (written == null) {
    return { ok: false, failure: { kind: "unavailable" } };
  }
  await recordUsage({
    purpose: "summary",
    provider: model.provider,
    model: model.name,
    automatic: !input.force,
    tokens: written.usage,
  });
  const text = withKnownLinks(
    written.text,
    articles.map((article) => article.id),
  );
  await db.digest.upsert({
    where: { day },
    create: { day, text },
    update: { text, createdAt: input.now },
  });
  return { ok: true, day };
}
