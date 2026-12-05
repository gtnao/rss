import { type AiProvider, resolveAiModel } from "@/domain/ai-model";
import { interestProfile, recommendationScore } from "@/domain/interest";
import type { Settings } from "@/domain/settings";
import type { InterestAdvisor } from "@/ports/interest-advisor";
import { getPrisma } from "@/prisma/client";
import type { UsecaseResult } from "@/usecases/_helpers/result";
import { recordUsage } from "@/usecases/_helpers/usage";

type Args = {
  deps: {
    interestAdvisor: InterestAdvisor;
    // The providers that can be asked here.
    aiProviders: AiProvider[];
  };
  input: {
    language: string;
    settings: Pick<
      Settings,
      | "summaryModel"
      | "interests"
      | "learnedInterests"
      | "recommendationWindowDays"
      | "recommendationBatchSize"
      | "recommendationIntervalMinutes"
      | "recommendArticles"
      | "mutedTopics"
    >;
    now: Date;
    // Judge now, whether or not a run is due.
    force: boolean;
  };
};

type Result = UsecaseResult<
  | { kind: "unavailable" }
  // The reader has runs come less often than the schedule.
  | { kind: "notDue" }
  // Nothing is known of the reader's interests yet.
  | { kind: "noProfile" },
  { ratedCount: number }
>;

const dayMs = 24 * 60 * 60 * 1_000;
// The setting that holds when articles were last judged. Not one the reader
// sets.
const ratedAtKey = "recommendationsRatedAt";
// The schedule does not run to the second: a run due within this of now
// counts as due.
const slackMs = 10 * 60 * 1_000;

// Has the newest unread articles not yet judged scored against the reader's
// interests. Each article is judged once: run again, it goes on with the
// rest.
export async function recommendArticles({
  deps,
  input,
}: Args): Promise<Result> {
  const db = getPrisma();
  // What is judged for: whether an article suits the reader, where they have
  // that done, and whether it is about what they do not want.
  const profile = input.settings.recommendArticles
    ? interestProfile(input.settings)
    : null;
  const avoid =
    input.settings.mutedTopics === "" ? null : input.settings.mutedTopics;
  if (profile == null && avoid == null) {
    return { ok: false, failure: { kind: "noProfile" } };
  }
  const model = resolveAiModel(input.settings.summaryModel, deps.aiProviders);
  if (model == null) {
    return { ok: false, failure: { kind: "unavailable" } };
  }
  const row = await db.setting.findUnique({
    where: { key: ratedAtKey },
    select: { value: true },
  });
  const ratedAt = row == null ? Number.NaN : Date.parse(JSON.parse(row.value));
  if (
    !input.force &&
    !Number.isNaN(ratedAt) &&
    input.now.getTime() - ratedAt <
      input.settings.recommendationIntervalMinutes * 60_000 - slackMs
  ) {
    return { ok: false, failure: { kind: "notDue" } };
  }
  const stamp = { value: JSON.stringify(input.now.toISOString()) };
  await db.setting.upsert({
    where: { key: ratedAtKey },
    create: { key: ratedAtKey, ...stamp },
    update: stamp,
  });
  // Older articles are not judged: the reader has moved on.
  const windowMs = input.settings.recommendationWindowDays * dayMs;
  const articles = await db.article.findMany({
    where: {
      read: { is: null },
      recommendation: { is: null },
      createdAt: { gt: new Date(input.now.getTime() - windowMs) },
      // What a feed brought, not what the reader clipped themselves.
      entries: { some: {} },
    },
    select: {
      id: true,
      title: true,
      excerpt: true,
      entries: { select: { feed: { select: { title: true } } }, take: 1 },
    },
    orderBy: { createdAt: "desc" },
    // Run again, it judges the next.
    take: input.settings.recommendationBatchSize,
  });
  if (articles.length === 0) {
    return { ok: true, ratedCount: 0 };
  }
  const judged = await deps.interestAdvisor.rate({
    model,
    language: input.language,
    profile,
    avoid,
    articles: articles.map((article) => ({
      id: article.id,
      title: article.title,
      excerpt: article.excerpt,
      feed: article.entries[0]?.feed.title ?? null,
    })),
  });
  if (judged == null) {
    return { ok: false, failure: { kind: "unavailable" } };
  }
  const { ratings } = judged;
  await recordUsage({
    purpose: "recommendation",
    provider: model.provider,
    model: model.name,
    automatic: true,
    tokens: judged.usage,
  });
  const rated = new Map(ratings.map((rating) => [rating.id, rating]));
  for (const article of articles) {
    // One the model left out counts as nothing to the reader, so that it is
    // not asked about again.
    const rating = rated.get(article.id);
    const muted = avoid != null && rating?.muted === true;
    // Nothing is recommended to a reader who has only muting done.
    const score =
      muted || profile == null
        ? recommendationScore.min
        : Math.min(
            recommendationScore.max,
            Math.max(recommendationScore.min, Math.round(rating?.score ?? 0)),
          );
    const data = { score, reason: rating?.reason.trim() ?? "" };
    await db.articleRecommendation.upsert({
      where: { articleId: article.id },
      create: { articleId: article.id, ...data },
      update: data,
    });
    if (muted) {
      // Out of the reader's way: kept, but as read.
      await db.articleRead.upsert({
        where: { articleId: article.id },
        create: { articleId: article.id },
        update: {},
      });
    }
  }
  return { ok: true, ratedCount: articles.length };
}
