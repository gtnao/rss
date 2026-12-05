import { type AiProvider, resolveAiModel } from "@/domain/ai-model";
import type { InterestSignal } from "@/domain/interest";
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
      | "learnedInterests"
      | "interestLearnIntervalDays"
      | "recommendationMinScore"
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
// Fewer of what was passed over: it corrects the profile, and is not to
// outweigh what the reader did.
const maxPassedOver = 20;
// How long a recommendation is given to be opened.
const passOverMs = 3 * dayMs;
// How much of what the reader wrote is told.
const notesPerHighlight = 3;
const noteLength = 300;

// Makes out anew what the reader is interested in, from what was made out
// before and what they marked, kept, asked about, opened and passed over
// since, and keeps it as a setting the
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
  const [highlights, favorites, readLaters, clips, chats, views, passedOver] =
    await Promise.all([
      db.articleHighlight.findMany({
        ...recent,
        select: {
          ...recent.select,
          comments: { select: { text: true }, take: notesPerHighlight },
        },
      }),
      db.articleFavorite.findMany(recent),
      db.articleReadLater.findMany(recent),
      db.articleClip.findMany(recent),
      // The articles asked about: conversations in which something was said.
      db.chat.findMany({
        where: {
          createdAt: { gt: since },
          articleId: { not: null },
          messages: { some: {} },
        },
        select: { articleId: true, article },
        orderBy: { createdAt: "desc" },
        take: maxSignals,
      }),
      db.articleView.findMany({ ...recent, distinct: ["articleId"] }),
      // Recommended, given days to be opened, and not opened. The days are
      // taken off both ends, so that each recommendation is looked at once.
      db.articleRecommendation.findMany({
        where: {
          score: { gte: input.settings.recommendationMinScore },
          createdAt: {
            gt: new Date(since.getTime() - passOverMs),
            lte: new Date(now.getTime() - passOverMs),
          },
          article: { views: { none: {} } },
        },
        select: { articleId: true, article },
        orderBy: { createdAt: "desc" },
        take: maxPassedOver,
      }),
    ]);
  // Each article once, by the most telling thing done with it.
  const seen = new Set<string>();
  const signals: InterestSignal[] = (
    [
      ["highlighted", highlights],
      ["favorite", favorites],
      ["readLater", readLaters],
      ["clipped", clips],
      ["discussed", chats],
      ["opened", views],
      ["passedOver", passedOver],
    ] as const
  ).flatMap(([kind, rows]) =>
    rows.flatMap((each) => {
      const { articleId, article } = each;
      if (articleId == null || article == null || seen.has(articleId)) {
        return [];
      }
      seen.add(articleId);
      return [
        {
          kind,
          title: article.title,
          feed: article.entries[0]?.feed.title ?? null,
          // Everything the reader wrote of the article's passages.
          ...(kind === "highlighted"
            ? {
                notes: highlights
                  .filter((highlight) => highlight.articleId === articleId)
                  .flatMap((highlight) => highlight.comments)
                  .map((comment) => comment.text.slice(0, noteLength)),
              }
            : {}),
        },
      ];
    }),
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
