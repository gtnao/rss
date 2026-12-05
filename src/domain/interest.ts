// How well an article suits the reader's interests, from 0 (nothing to them)
// to 3 (not to be missed).
export const recommendationScore = { min: 0, max: 3 };
// From this score on an article is listed among the recommended.
export const recommendedFrom = 2;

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
