import type { TokenUsage, UsagePurpose } from "@/domain/usage";
import { getPrisma } from "@/prisma/client";

// Keeps what one asking of a paid service took. A failure to keep it is
// not one of what was asked for.
export async function recordUsage(input: {
  purpose: UsagePurpose;
  provider: string;
  model: string;
  automatic: boolean;
  tokens?: TokenUsage;
  characters?: number;
}): Promise<void> {
  try {
    await getPrisma().usage.create({
      data: {
        purpose: input.purpose,
        provider: input.provider,
        model: input.model,
        automatic: input.automatic,
        inputTokens: input.tokens?.inputTokens ?? 0,
        cachedInputTokens: input.tokens?.cachedInputTokens ?? 0,
        outputTokens: input.tokens?.outputTokens ?? 0,
        characters: input.characters ?? 0,
      },
    });
  } catch (error) {
    console.error("usage", error);
  }
}
