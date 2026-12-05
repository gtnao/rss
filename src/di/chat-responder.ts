import { env, waitUntil } from "cloudflare:workers";
import { createOpenAIChatResponder } from "@/adapters/openai/chat-responder";
import type { ChatResponder } from "@/ports/chat-responder";

export function getChatResponder(): ChatResponder {
  chatResponder ??= createOpenAIChatResponder({
    apiKey: env.OPENAI_API_KEY,
    model: "gpt-5-mini",
    maxSteps: 6,
    keepAlive: (work) => waitUntil(work),
  });
  return chatResponder;
}

let chatResponder: ChatResponder | undefined;
