import { z } from "zod";
import { listedTranslationPrice, modelPriceSchema } from "@/domain/ai-price";
import { digestHourRange } from "@/domain/digest";
import { mutedKeywordLimit, mutedTopicsLength } from "@/domain/mute";
import { retentionDaysRange } from "@/domain/retention";
import { parseAiModel } from "./ai-model";
import { chatToolSettingsSchema } from "./chat-tool";
import {
  appLanguages,
  type ContentLanguage,
  contentLanguages,
  defaultAppLanguage,
} from "./language";
import { translationEngines } from "./translation";

export const settingInstructionsLength = { max: 2_000 };
export const settingInterestsLength = { max: 3_000 };
export const interestLearnIntervalRange = { min: 1, max: 30 };
export const recommendationWindowRange = { min: 1, max: 30 };
export const recommendationBatchRange = { min: 5, max: 100 };
export const recommendationMinScoreRange = { min: 2, max: 3 };
// How often the scheduled work runs, in minutes: the Worker's cron trigger
// in wrangler.jsonc, which this is kept in step with.
export const scheduleIntervalMinutes = 30;
export const feedFetchIntervalRange = {
  min: scheduleIntervalMinutes,
  max: 1_440,
  step: scheduleIntervalMinutes,
};
// How often articles are judged: on the schedule's steps, like the feeds.
export const recommendationIntervalRange = feedFetchIntervalRange;
export const listLinesRange = { min: 1, max: 8 };
// How a list lays its articles out: a row each with its excerpt and picture,
// a line each, or cards led by their pictures.
export const listLayouts = ["standard", "compact", "cards"] as const;
export type ListLayout = (typeof listLayouts)[number];
export const settingModelLength = { max: 100 };
export const dailyAutomationLimit = { max: 1_000 };
// As many as one query to D1 can ask about.
export const feedItemLimitRange = { min: 10, max: 100 };
export const chatMaxStepsRange = { min: 1, max: 100 };

// A model as provider:name (see the AI models of the domain), or null to
// leave the choice to the app.
const model = z
  .string()
  .trim()
  .max(settingModelLength.max)
  .refine((value) => parseAiModel(value) != null)
  .nullable()
  .catch(null);
const instructions = z
  .string()
  .trim()
  .max(settingInstructionsLength.max)
  .catch("");
const interests = z.string().trim().max(settingInterestsLength.max).catch("");
const ranged = (range: { min: number; max: number }, fallback: number) =>
  z.number().int().min(range.min).max(range.max).catch(fallback);
const dailyLimit = (fallback: number) =>
  z.number().int().min(0).max(dailyAutomationLimit.max).catch(fallback);

export const defaultTimeZone = "Asia/Tokyo";
const timeZone = z
  .string()
  .refine((value) => {
    try {
      new Intl.DateTimeFormat("en", { timeZone: value });
      return true;
    } catch {
      return false;
    }
  })
  .catch(defaultTimeZone);
// A language for what is made of articles, or null for the app's own.
const contentLanguage = z.enum(contentLanguages).nullable().catch(null);

// What the reader can set the app to do, each with what it is until set.
// Whoever runs a copy of the app sets these for themselves.
export const settingsSchema = z.object({
  // The language the app speaks, and the zone its days and times are told
  // in.
  language: z.enum(appLanguages).catch(defaultAppLanguage),
  timeZone,
  // The language articles are translated into, and the one they are
  // summarized in.
  translationLanguage: contentLanguage,
  summaryLanguage: contentLanguage,
  // The models asked.
  chatModel: model,
  summaryModel: model,
  // What translates articles: the translation service, or a model, and
  // then which.
  translationEngine: z.enum(translationEngines).catch("google"),
  translationModel: model,
  // Added to what the assistant, and the summarizer, are told: how the
  // reader wants to be answered.
  chatInstructions: instructions,
  // How many times one reply may go back to its tools: each round is
  // another asking of the model.
  chatMaxSteps: z
    .number()
    .int()
    .min(chatMaxStepsRange.min)
    .max(chatMaxStepsRange.max)
    .catch(30),
  // What the assistant may use in a conversation, tool by tool.
  // What the reader says each model charges, where it is not as listed, by
  // the model as named here (openai:gpt-5-mini), and what translating a
  // million characters with the service costs: for the estimate of what was
  // spent.
  modelPrices: z.record(z.string().max(120), modelPriceSchema).catch({}),
  translationPrice: z.number().min(0).max(10_000).catch(listedTranslationPrice),
  // Articles whose title or description has one of these words are not
  // taken from the feeds.
  mutedKeywords: z
    .array(z.string().trim().min(1).max(mutedKeywordLimit.length))
    .max(mutedKeywordLimit.count)
    .catch([]),
  // What the reader does not want to see, in their own words: the new
  // articles found to be about it are marked read as they are judged.
  mutedTopics: z.string().trim().max(mutedTopicsLength.max).catch(""),
  // For how many days articles are kept. Null keeps them for good. Those
  // the reader marked or clipped are always kept, and so are the unread
  // unless they are let go too.
  articleRetentionDays: z
    .number()
    .int()
    .min(retentionDaysRange.min)
    .max(retentionDaysRange.max)
    .nullable()
    .catch(null),
  retainUnread: z.boolean().catch(true),
  // The colors and the font the app is shown in, by name, on every device.
  // One the app does not have is shown as its default.
  theme: z.string().max(40).catch("default"),
  font: z.string().max(40).catch("system"),
  // New articles are matched with those of other feeds that tell the same
  // story.
  groupStories: z.boolean().catch(true),
  // A digest of what the feeds brought is written once a day, from this
  // hour of the day on.
  digestEnabled: z.boolean().catch(false),
  digestHour: ranged(digestHourRange, 7),
  chatTools: chatToolSettingsSchema,
  summaryInstructions: instructions,
  // How many articles a day are translated, and summarized, without being
  // asked for, in the feeds set to have it done. What the reader asks for
  // by hand is not counted and not held back.
  dailyAutoTranslations: dailyLimit(30),
  dailyAutoSummaries: dailyLimit(30),
  // How many of a feed's newest entries one fetch takes.
  feedItemLimit: z
    .number()
    .int()
    .min(feedItemLimitRange.min)
    .max(feedItemLimitRange.max)
    .catch(50),
  // What a feed is set to have done to its articles when it is added,
  // unless the reader says otherwise there.
  newFeedAutoTranslate: z.boolean().catch(false),
  newFeedAutoSummarize: z.boolean().catch(false),
  // Lists show an article by what was made of it, where there is any: its
  // title as translated, and how its summary opens in place of its excerpt.
  listTranslatedTitles: z.boolean().catch(true),
  listSummaries: z.boolean().catch(true),
  // What the reader is interested in: in their own words, and as the app
  // has made out from what they open and keep. Both can be written over.
  interests: interests,
  learnedInterests: interests,
  // The app goes on making out the reader's interests from use.
  learnInterests: z.boolean().catch(true),
  // New articles are judged against those interests, and the ones that
  // suit them are listed.
  recommendArticles: z.boolean().catch(true),
  // How many days pass between two makings-out of the reader's interests.
  interestLearnIntervalDays: ranged(interestLearnIntervalRange, 1),
  // How many days back an unread article is still judged.
  recommendationWindowDays: ranged(recommendationWindowRange, 3),
  // How many minutes pass between two runs of judging. A model is asked
  // only in a run that is due, whatever the schedule.
  recommendationIntervalMinutes: ranged(
    recommendationIntervalRange,
    scheduleIntervalMinutes,
  ),
  // How many articles are judged in one run.
  recommendationBatchSize: ranged(recommendationBatchRange, 40),
  // The score, of 0 to 3, from which an article is listed as recommended.
  recommendationMinScore: ranged(recommendationMinScoreRange, 2),
  // How many minutes pass before a feed is fetched again on schedule. The
  // schedule itself runs every half hour, so this is kept to its steps.
  feedFetchIntervalMinutes: ranged(
    feedFetchIntervalRange,
    scheduleIntervalMinutes,
  ),
  // How many lines of an article's excerpt, and of its summary, a list
  // shows.
  // How a list lays its articles out until the reader, looking at one,
  // chooses otherwise for the while.
  listLayout: z.enum(listLayouts).catch("standard"),
  listExcerptLines: ranged(listLinesRange, 2),
  listSummaryLines: ranged(listLinesRange, 5),
});

export type Settings = z.infer<typeof settingsSchema>;
export type SettingKey = keyof Settings;

export function translationLanguageOf(
  settings: Pick<Settings, "language" | "translationLanguage">,
): ContentLanguage {
  return settings.translationLanguage ?? settings.language;
}

export function summaryLanguageOf(
  settings: Pick<Settings, "language" | "summaryLanguage">,
): ContentLanguage {
  return settings.summaryLanguage ?? settings.language;
}

// What is done to an article without being asked for.
export type AutomationKind = "translate" | "summarize";

export function dailyLimitOf(settings: Settings, kind: AutomationKind): number {
  return kind === "translate"
    ? settings.dailyAutoTranslations
    : settings.dailyAutoSummaries;
}

// The day an allowance is counted for, as in 2026-12-05.
export function automationDay(now: Date, timeZone: string): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}
