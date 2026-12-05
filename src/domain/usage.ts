// What a service paid for by use is asked for.
export const usagePurposes = [
  "chat",
  "summary",
  "translation",
  "recommendation",
  "interests",
  "digest",
  "stories",
] as const;
export type UsagePurpose = (typeof usagePurposes)[number];

// How much a model read and wrote for one asking.
export type TokenUsage = {
  // All that was read, what came from the provider's cache included.
  inputTokens: number;
  outputTokens: number;
  // How much of what was read came from the provider's cache, where it
  // tells: charged at a fraction.
  cachedInputTokens?: number;
};
