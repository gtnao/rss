// What a service paid for by use is asked for.
export const usagePurposes = [
  "chat",
  "summary",
  "recommendation",
  "interests",
  "translation",
] as const;
export type UsagePurpose = (typeof usagePurposes)[number];

// How much a model read and wrote for one asking.
export type TokenUsage = { inputTokens: number; outputTokens: number };
