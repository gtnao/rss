import { z } from "zod";

// What a model charges, in US dollars for a million tokens: of what it is
// given, of what it is given that it had kept from before, and of what it
// writes.
export const modelPriceSchema = z.object({
  input: z.number().min(0).max(10_000),
  cachedInput: z.number().min(0).max(10_000),
  output: z.number().min(0).max(10_000),
});
export type ModelPrice = z.infer<typeof modelPriceSchema>;

// The prices as the providers listed them when this was written, by how the
// model's name begins: the longest beginning that fits is taken. They
// change, and the reader can set their own.
const listedPrices: [prefix: string, price: ModelPrice][] = [
  [
    "openai:text-embedding-3-small",
    { input: 0.02, cachedInput: 0.02, output: 0 },
  ],
  ["openai:gpt-5-nano", { input: 0.05, cachedInput: 0.005, output: 0.4 }],
  ["openai:gpt-5-mini", { input: 0.25, cachedInput: 0.025, output: 2 }],
  ["openai:gpt-5", { input: 1.25, cachedInput: 0.125, output: 10 }],
  ["anthropic:claude-fable-5-2", { input: 8, cachedInput: 0.2, output: 40 }],
  ["anthropic:claude-opus-5-5", { input: 4, cachedInput: 0.2, output: 20 }],
  ["anthropic:claude-sonnet-5-5", { input: 2, cachedInput: 0.1, output: 10 }],
  [
    "anthropic:claude-haiku-5-5",
    { input: 0.1, cachedInput: 0.01, output: 0.5 },
  ],
];

// What Google charges to translate a million characters, in US dollars.
export const listedTranslationPrice = 20;

// The price of a model (named as in the settings: openai:gpt-5-mini): the
// reader's, or else the listed one. Null when neither is known.
export function modelPriceOf(
  model: string,
  set: Record<string, ModelPrice>,
): ModelPrice | null {
  return (
    set[model] ??
    listedPrices
      .filter(([prefix]) => model.startsWith(prefix))
      .sort(([one], [other]) => other.length - one.length)[0]?.[1] ??
    null
  );
}

// What the tokens cost, in US dollars. The tokens given count those kept
// from before, which are charged less.
export function tokenCost(
  price: ModelPrice,
  tokens: {
    inputTokens: number;
    cachedInputTokens: number;
    outputTokens: number;
  },
): number {
  return (
    ((tokens.inputTokens - tokens.cachedInputTokens) * price.input +
      tokens.cachedInputTokens * price.cachedInput +
      tokens.outputTokens * price.output) /
    1_000_000
  );
}
