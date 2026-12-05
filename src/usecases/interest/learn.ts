import { type AiProvider, resolveAiModel } from "@/domain/ai-model";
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
      "summaryModel" | "learnedInterests" | "interestLearnIntervalDays"
    >;
    now: Date;
    // Learns again even though it did not long ago.
    force: boolean;
  };
};

type Result = UsecaseResult<
  | { kind: "unavailable" }
  // Learned not long ago.
  | { kind: "notDue" }
  // The reader did nothing since to learn from.
  | { kind: "nothingNew" }
>;

// The setting that holds when the interests were last learned. Not one the
// reader sets.
const learnedAtKey = "interestsLearnedAt";
const dayMs = 24 * 60 * 60 * 1_000;
// How far back is looked the first time.
const firstWindowMs = 30 * dayMs;
// The schedule does not run to the second: a learning due within this of
// now counts as due.
const slackMs = 10 * 60 * 1_000;
// How many of each kind of thing done are looked at, the latest first.
const maxSignals = 60;

// Makes out anew what the reader is interested in, from what was made out
// before and what they kept and opened since, and keeps it as a setting the
// reader can write over.
export async function learnInterests({ deps, input }: Args): Promise<Result> {
  const db = getPrisma();
  const { now } = input;
  const row = await db.setting.findUnique({
    where: { key: learnedAtKey },
    select: { value: true },
  });
  const parsed = row == null ? Number.NaN : Date.parse(JSON.parse(row.value));
  const learnedAt = Number.isNaN(parsed) ? null : new Date(parsed);
  if (
    !input.force &&
    learnedAt != null &&
    now.getTime() - learnedAt.getTime() <
      input.settings.interestLearnIntervalDays * dayMs - slackMs
  ) {
    return { ok: false, failure: { kind: "notDue" } };
  }
  const model = resolveAiModel(input.settings.summaryModel, deps.aiProviders);
  if (model == null) {
    return { ok: false, failure: { kind: "unavailable" } };
  }
  const since = learnedAt ?? new Date(now.getTime() - firstWindowMs);
  const article = {
    select: {
      title: true,
      entries: {
        select: { feed: { select: { title: true } } },
        take: 1,
      },
    },
  };
  const recent = {
    where: { createdAt: { gt: since } },
    select: { articleId: true, article },
    orderBy: { createdAt: "desc" as const },
    take: maxSignals,
  };
  const [favorites, readLaters, views] = await Promise.all([
    db.articleFavorite.findMany(recent),
    db.articleReadLater.findMany(recent),
    db.articleView.findMany({ ...recent, distinct: ["articleId"] }),
  ]);
  // Each article once, by the most telling thing done with it.
  const seen = new Set<string>();
  const signals = (
    [
      ["favorite", favorites],
      ["readLater", readLaters],
      ["opened", views],
    ] as const
  ).flatMap(([kind, rows]) =>
    rows
      .filter((each) => !seen.has(each.articleId) && seen.add(each.articleId))
      .map((each) => ({
        kind,
        title: each.article.title,
        feed: each.article.entries[0]?.feed.title ?? null,
      })),
  );
  if (signals.length === 0) {
    return { ok: false, failure: { kind: "nothingNew" } };
  }
  const made = await deps.interestAdvisor.profile({
    model,
    language: input.language,
    learned: input.settings.learnedInterests,
    signals,
  });
  if (made == null) {
    return { ok: false, failure: { kind: "unavailable" } };
  }
  const { profile } = made;
  await recordUsage({
    purpose: "interests",
    provider: model.provider,
    model: model.name,
    automatic: !input.force,
    tokens: made.usage,
  });
  for (const [key, value] of [
    ["learnedInterests", profile],
    [learnedAtKey, now.toISOString()],
  ] as const) {
    const data = { value: JSON.stringify(value) };
    await db.setting.upsert({
      where: { key },
      create: { key, ...data },
      update: data,
    });
  }
  return { ok: true };
}
