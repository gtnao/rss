import { z } from "zod";
import { getAiProviders } from "@/di/ai-providers";
import { getArticleContentStore } from "@/di/article-content-store";
import { getChatResponder } from "@/di/chat-responder";
import { chatMessageLength } from "@/domain/chat";
import { toolDecisionPart } from "@/domain/chat-tool";
import { getPrisma } from "@/prisma/client";
import { readSettings } from "@/queries/setting";
import { respondToChat } from "@/usecases/chat/respond";
import { chatTools } from "../_helpers/chat-tools";
import type { Route } from "./+types/route";

// The reader's latest message, as the AI SDK's chat sends it. What was said
// before is read from the database, not taken from the browser.
const bodySchema = z.object({
  message: z.object({
    id: z.string().min(1).max(64),
    role: z.literal("user"),
    parts: z.array(
      z.object({
        type: z.string(),
        text: z.string().optional(),
        data: z.unknown().optional(),
      }),
    ),
  }),
});

// How the reader answers whether a tool may be used: which use, and yes or
// no.
const decisionSchema = z.object({
  messageId: z.string().min(1).max(64),
  toolCallId: z.string().min(1).max(200),
  allow: z.boolean(),
});

// Answers in a conversation, streaming the reply.
export async function action({ params, request }: Route.ActionArgs) {
  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  const text = parsed.success
    ? parsed.data.message.parts
        .filter((part) => part.type === "text")
        .map((part) => part.text ?? "")
        .join("")
        .trim()
    : "";
  const decision = parsed.success
    ? decisionSchema.safeParse(
        parsed.data.message.parts.find((part) => part.type === toolDecisionPart)
          ?.data,
      )
    : null;
  if (
    !parsed.success ||
    !z.uuid().safeParse(params.chatId).success ||
    (decision?.success !== true &&
      (text === "" || text.length > chatMessageLength.max))
  ) {
    return new Response(null, { status: 400 });
  }
  const settings = await readSettings(getPrisma());
  const result = await respondToChat({
    deps: {
      chatResponder: getChatResponder(),
      chatTools: chatTools(),
      articleContentStore: getArticleContentStore(),
      aiProviders: getAiProviders(),
    },
    input: {
      chatId: params.chatId,
      message:
        decision?.success === true
          ? { id: parsed.data.message.id, decision: decision.data }
          : { id: parsed.data.message.id, text },
      language: settings.language,
      settings,
    },
  });
  if (result.ok) {
    return result.response;
  }
  return new Response(null, {
    status:
      result.failure.kind === "notFound"
        ? 404
        : result.failure.kind === "unavailable"
          ? 503
          : 409,
  });
}
