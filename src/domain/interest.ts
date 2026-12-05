import { z } from "zod";
// How well an article suits the reader's interests, from 0 (nothing to them)
// to 3 (not to be missed).
export const recommendationScore = { min: 0, max: 3 };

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
