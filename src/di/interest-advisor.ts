import { createAnthropicInterestAdvisor } from "@/adapters/anthropic/interest-advisor";
import { createOpenAIInterestAdvisor } from "@/adapters/openai/interest-advisor";
import type { AiProvider } from "@/domain/ai-model";
import type { InterestAdvisor } from "@/ports/interest-advisor";
import { aiProviderKey } from "./ai-providers";

const config = { timeoutMs: 90_000 };

// Asks the provider of the model it is given.
export function getInterestAdvisor(): InterestAdvisor {
  return {
    async profile(args) {
      return (await of(args.model.provider)?.profile(args)) ?? null;
    },
    async rate(args) {
      return (await of(args.model.provider)?.rate(args)) ?? null;
    },
  };
}

function of(provider: AiProvider): InterestAdvisor | null {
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
      ? createOpenAIInterestAdvisor({ apiKey, ...config })
      : createAnthropicInterestAdvisor({ apiKey, ...config });
  advisors.set(provider, advisor);
  return advisor;
}

const advisors = new Map<AiProvider, InterestAdvisor>();
