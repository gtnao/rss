import type { AiProvider } from "@/domain/ai-model";
import type { InterestAdvisor } from "@/ports/interest-advisor";
import { aiProviderKey } from "./ai-providers";

const config = { timeoutMs: 90_000 };

// Asks the provider of the model it is given.
export function getInterestAdvisor(): InterestAdvisor {
  return {
    async profile(args) {
      return (await (await of(args.model.provider))?.profile(args)) ?? null;
    },
    async rate(args) {
      return (await (await of(args.model.provider))?.rate(args)) ?? null;
    },
  };
}

// Loaded when first asked: what talks to the provider is large, and an
// instance of the Worker that never asks would pay for it as it starts.
async function of(provider: AiProvider): Promise<InterestAdvisor | null> {
  const made = advisors.get(provider);
  if (made != null) {
    return made;
  }
  const apiKey = aiProviderKey(provider);
  if (apiKey == null) {
    return null;
  }
  const advisor =
    provider === "openai"
      ? (
          await import("@/adapters/openai/interest-advisor")
        ).createOpenAIInterestAdvisor({ apiKey, ...config })
      : (
          await import("@/adapters/anthropic/interest-advisor")
        ).createAnthropicInterestAdvisor({ apiKey, ...config });
  advisors.set(provider, advisor);
  return advisor;
}

const advisors = new Map<AiProvider, InterestAdvisor>();
