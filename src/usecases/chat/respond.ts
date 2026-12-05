import type { UIMessage } from "ai";
import { v7 as uuidv7 } from "uuid";
import { type AiProvider, resolveAiModel } from "@/domain/ai-model";
import { chatSystemPrompt, chatTitle } from "@/domain/chat";
import type { Settings } from "@/domain/settings";
import type { ArticleContentStore } from "@/ports/article-content-store";
import type { ChatResponder, ChatTool } from "@/ports/chat-responder";
import { getPrisma } from "@/prisma/client";
import type { UsecaseResult } from "@/usecases/_helpers/result";
import { recordUsage } from "@/usecases/_helpers/usage";

type Args = {
  deps: {
    chatResponder: ChatResponder;
    // What the assistant may look up to answer.
    chatTools: ChatTool[];
    articleContentStore: ArticleContentStore;
    // The providers that can be asked here.
    aiProviders: AiProvider[];
  };
  input: {
    chatId: string;
    // What the reader said, under the id the browser gave it.
    message: { id: string; text: string };
    language: string;
    settings: Pick<Settings, "chatModel" | "chatInstructions">;
  };
};

type Result = UsecaseResult<
  { kind: "notFound" } | { kind: "messageTaken" } | { kind: "unavailable" },
  { response: Response }
>;

// Keeps what the reader said and has the assistant answer it, given all that
// was said before. The answer is streamed, and kept once it is complete.
// Sending the same message again does not say it twice.
export async function respondToChat({ deps, input }: Args): Promise<Result> {
  const db = getPrisma();
  // Before anything is kept: a message nobody can answer is not said.
  const { settings } = input;
  const model = resolveAiModel(settings.chatModel, deps.aiProviders);
  if (model == null) {
    return { ok: false, failure: { kind: "unavailable" } };
  }
  const chat = await db.chat.findUnique({
    where: { id: input.chatId },
    select: {
      id: true,
      title: true,
      article: { select: { id: true, title: true, url: true } },
    },
  });
  if (chat == null) {
    return { ok: false, failure: { kind: "notFound" } };
  }
  const said = await db.chatMessage.findUnique({
    where: { id: input.message.id },
    select: { chatId: true },
  });
  if (said != null && said.chatId !== chat.id) {
    return { ok: false, failure: { kind: "messageTaken" } };
  }
  if (said == null) {
    await db.chatMessage.create({
      data: {
        id: input.message.id,
        chatId: chat.id,
        role: "user",
        parts: JSON.stringify([{ type: "text", text: input.message.text }]),
      },
    });
  }
  // Also marks the conversation as the latest spoken in.
  await db.chat.update({
    where: { id: chat.id },
    data: { title: chat.title ?? chatTitle(input.message.text) },
  });

  const [history, content] = await Promise.all([
    db.chatMessage.findMany({
      where: { chatId: chat.id },
      select: { id: true, role: true, parts: true },
      orderBy: [{ createdAt: "asc" }, { id: "asc" }],
    }),
    chat.article == null
      ? null
      : deps.articleContentStore.get({ articleId: chat.article.id }),
  ]);
  const response = await deps.chatResponder.respond({
    model,
    system: chatSystemPrompt({
      instructions: settings.chatInstructions,
      language: input.language,
      now: new Date(),
      article:
        chat.article == null
          ? null
          : {
              id: chat.article.id,
              title: chat.article.title,
              url: chat.article.url,
              content,
            },
    }),
    messages: history.map(storedMessage),
    tools: deps.chatTools,
    replyId: uuidv7(),
    async onUsage(tokens) {
      await recordUsage({
        purpose: "chat",
        provider: model.provider,
        model: model.name,
        automatic: false,
        tokens,
      });
    },
    async onFinish(reply) {
      const data = { parts: JSON.stringify(keptParts(reply.parts)) };
      await db.chatMessage.upsert({
        where: { id: reply.id },
        create: { id: reply.id, chatId: chat.id, role: "assistant", ...data },
        update: data,
      });
    },
  });
  return { ok: true, response };
}

// The parts of a reply as they are kept: without the text of the articles
// the assistant read to write it. A reply would otherwise weigh as much as
// all it read, each time the conversation is opened or continued. The
// assistant reads an article again when it needs it again.
function keptParts(parts: UIMessage["parts"]): UIMessage["parts"] {
  return parts.map((part): UIMessage["parts"][number] => {
    if (part.type !== "tool-getArticle" || !("output" in part)) {
      return part;
    }
    const output = part.output as { content?: unknown } | null | undefined;
    return typeof output?.content === "string"
      ? ({
          ...part,
          output: { ...output, content: omittedContent },
        } as UIMessage["parts"][number])
      : part;
  });
}

const omittedContent =
  "(Not kept with the conversation. Read the article again if it is needed.)";

// A message as it was kept, in the form the AI SDK takes and shows.
export function storedMessage(message: {
  id: string;
  role: string;
  parts: string;
}): UIMessage {
  return {
    id: message.id,
    role: message.role === "user" ? "user" : "assistant",
    // Also for replies kept before what was read was left out.
    parts: keptParts(JSON.parse(message.parts) as UIMessage["parts"]),
  };
}
