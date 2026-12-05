import { env } from "cloudflare:workers";
import { type AiProvider, aiProviders } from "@/domain/ai-model";

// The key of each provider, where this copy of the app was given one. Not
// every copy has both, so they are not part of the declared environment.
export function aiProviderKey(provider: AiProvider): string | null {
  const keys = env as unknown as Record<string, string | undefined>;
  const key =
    provider === "openai" ? keys.OPENAI_API_KEY : keys.ANTHROPIC_API_KEY;
  return key == null || key.trim() === "" ? null : key;
}

// The providers that can be asked here.
export function getAiProviders(): AiProvider[] {
  return aiProviders.filter((provider) => aiProviderKey(provider) != null);
}
