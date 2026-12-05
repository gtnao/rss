import { z } from "zod";
// How well an article suits the reader's interests, from 0 (nothing to them)
// to 3 (not to be missed).
export const recommendationScore = { min: 0, max: 3 };

// What the reader did with an article, from what says most of their
// interests to what says least. passedOver says the opposite: the app
// recommended it and it was left unopened for days.
export const interestSignalKinds = [
  "highlighted",
  "favorite",
  "readLater",
  "clipped",
  "discussed",
  "opened",
  "passedOver",
] as const;
export type InterestSignal = {
  kind: (typeof interestSignalKinds)[number];
  title: string;
  feed: string | null;
  // What the reader wrote of the passages they marked, in their own words.
  notes?: string[];
};

// How the model is told to keep the profile of the reader's interests, the
// same whoever is asked.
export function profileInstructions(input: { languageName: string }): string {
  return [
    "You keep a short profile of what a reader of a feed reader is interested in.",
    "You are given the profile made out before (possibly empty) and what the reader did with articles since. highlighted are articles they marked passages of, with what they wrote of them where they did: their own words, which say most. favorite, readLater and clipped are articles they chose to keep. discussed are articles they asked the assistant about. opened are articles they read. passedOver are articles the app recommended on the strength of the profile that they then left unopened for days: signs that the profile reaches too far there.",
    `Answer with the updated profile only: a Markdown list of at most twelve items in ${input.languageName}, each a topic or kind of article with the specifics that tell it apart (technologies, fields, companies, depth), the strongest interests first.`,
    "Keep what still holds, sharpen it with what is new, narrow or drop what was passed over more than once, and drop what the newer reading no longer bears out. Do not list single articles, and do not guess beyond what the titles and the reader's words show.",
  ].join("\n");
}

export function profilePrompt(input: {
  learned: string;
  signals: InterestSignal[];
}): string {
  const lines = input.signals.map((signal) =>
    [
      `- [${signal.kind}] ${signal.title}${signal.feed == null ? "" : ` (${signal.feed})`}`,
      ...(signal.notes ?? []).map((note) => `  - the reader wrote: ${note}`),
    ].join("\n"),
  );
  return `# Profile so far\n\n${input.learned === "" ? "(none)" : input.learned}\n\n# Since then\n\n${lines.join("\n")}`;
}

// What the reader is interested in, as the model is told it: their own
// words first, which count for more, then what the app made out. Null when
// neither says anything.
export function interestProfile(input: {
  interests: string;
  learnedInterests: string;
}): string | null {
  const parts = [
    input.interests === ""
      ? null
      : `In the reader's own words:\n${input.interests}`,
    input.learnedInterests === ""
      ? null
      : `Made out from what they read:\n${input.learnedInterests}`,
  ].filter((part) => part != null);
  return parts.length === 0 ? null : parts.join("\n\n");
}

// How the model is told to judge articles, the same whoever is asked.
export function ratingInstructions(input: {
  languageName: string;
  // Whether the reader said what they do not want.
  avoiding: boolean;
}): string {
  return [
    "You judge which new articles a reader of a feed reader would want to read, from what they are interested in.",
    "Score each article: 3 not to be missed, 2 likely of interest, 1 only loosely related, 0 nothing to them. Most articles are 0 or 1. What the reader wrote of themselves counts for more than what was made out from their reading.",
    `Give a reason for each article scored 2 or 3: a short phrase in ${input.languageName} that names what in the article the reader cares about, as a label would, without saying that it matches or is of interest. For the others the reason is an empty string.`,
    input.avoiding
      ? "The reader also said what they do not want to see. Set muted to true for an article that is clearly about that, and score it 0. When in doubt it is not muted."
      : "Set muted to false for every article.",
    "Use the ids exactly as given.",
  ].join("\n");
}

export function ratingPrompt(input: {
  profile: string | null;
  avoid: string | null;
  articleLines: string;
}): string {
  return [
    `# The reader's interests\n\n${input.profile ?? "(Nothing is known yet.)"}`,
    ...(input.avoid == null
      ? []
      : [`# What the reader does not want to see\n\n${input.avoid}`]),
    `# Articles\n\n${input.articleLines}`,
  ].join("\n\n");
}

export const ratingsSchema = z.object({
  ratings: z.array(
    z.object({
      id: z.string(),
      score: z.number(),
      reason: z.string(),
      muted: z.boolean(),
    }),
  ),
});
