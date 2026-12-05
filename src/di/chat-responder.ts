import { waitUntil } from "cloudflare:workers";
import type { AiProvider } from "@/domain/ai-model";
import type { ChatResponder } from "@/ports/chat-responder";
import { aiProviderKey } from "./ai-providers";

const config = {
  maxSteps: 6,
  keepAlive: (work: Promise<unknown>) => waitUntil(work),
};

// Asks the provider of the model it is given.
export function getChatResponder(): ChatResponder {
  return {
    async respond(args) {
      return (
        (await (await of(args.model.provider))?.respond(args)) ??
        // The usecase asks only providers that can be asked here.
        new Response(null, { status: 503 })
      );
    },
  };
}

// Loaded when first asked: what talks to the provider is large, and an
// instance of the Worker that never asks would pay for it as it starts.
async function of(provider: AiProvider): Promise<ChatResponder | null> {
  const made = responders.get(provider);
  if (made != null) {
    return made;
  }
  const apiKey = aiProviderKey(provider);
  if (apiKey == null) {
    return null;
  }
  const responder =
    provider === "openai"
      ? (
          await import("@/adapters/openai/chat-responder")
        ).createOpenAIChatResponder({ apiKey, ...config })
      : (
          await import("@/adapters/anthropic/chat-responder")
        ).createAnthropicChatResponder({ apiKey, ...config });
  responders.set(provider, responder);
  return responder;
}

const responders = new Map<AiProvider, ChatResponder>();
