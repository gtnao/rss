import { waitUntil } from "cloudflare:workers";
import { createAnthropicChatResponder } from "@/adapters/anthropic/chat-responder";
import { createOpenAIChatResponder } from "@/adapters/openai/chat-responder";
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
        (await of(args.model.provider)?.respond(args)) ??
        // The usecase asks only providers that can be asked here.
        new Response(null, { status: 503 })
      );
    },
  };
}

function of(provider: AiProvider): ChatResponder | null {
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
      ? createOpenAIChatResponder({ apiKey, ...config })
      : createAnthropicChatResponder({ apiKey, ...config });
  responders.set(provider, responder);
  return responder;
}

const responders = new Map<AiProvider, ChatResponder>();
