import { z } from "zod";
import { getArticleContentStore } from "@/di/article-content-store";
import { getChatResponder } from "@/di/chat-responder";
import { chatMessageLength } from "@/domain/chat";
import { locale } from "@/i18n/config";
import { respondToChat } from "@/usecases/chat/respond";
import { chatTools } from "../_helpers/chat-tools";
import type { Route } from "./+types/route";

// The reader's latest message, as the AI SDK's chat sends it. What was said
// before is read from the database, not taken from the browser.
const bodySchema = z.object({
  message: z.object({
    id: z.string().min(1).max(64),
    role: z.literal("user"),
    parts: z.array(z.object({ type: z.string(), text: z.string().optional() })),
  }),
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
  if (!parsed.success || text === "" || text.length > chatMessageLength.max) {
    return new Response(null, { status: 400 });
  }
  const result = await respondToChat({
    deps: {
      chatResponder: getChatResponder(),
      chatTools: chatTools(),
      articleContentStore: getArticleContentStore(),
    },
    input: {
      chatId: params.chatId,
      message: { id: parsed.data.message.id, text },
      language: locale,
    },
  });
  if (result.ok) {
    return result.response;
  }
  return new Response(null, {
    status: result.failure.kind === "notFound" ? 404 : 409,
  });
}
