import type { UIMessage } from "ai";
import { v7 as uuidv7 } from "uuid";
import { type AiProvider, resolveAiModel } from "@/domain/ai-model";
import { chatSystemPrompt, chatTitle } from "@/domain/chat";
import {
  chatToolPermission,
  pendingApproval,
  sameToolInput,
  type ToolApproval,
  toolApprovalOf,
  toolDecisionNote,
  toolDecisionPart,
} from "@/domain/chat-tool";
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
    // What the reader said, under the id the browser gave it: words, or
    // whether a use of a tool that waited on them may go ahead.
    message: { id: string } & (
      | { text: string }
      | { decision: { messageId: string; toolCallId: string; allow: boolean } }
    );
    language: string;
    settings: Pick<Settings, "chatModel" | "chatInstructions" | "chatTools">;
  };
};

type Result = UsecaseResult<
  | { kind: "notFound" }
  | { kind: "messageTaken" }
  | { kind: "unavailable" }
  // Nothing waits on the answer given.
  | { kind: "notPending" },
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
  const select = {
    id: true,
    title: true,
    article: { select: { id: true, title: true, url: true } },
  } as const;
  // A conversation begins with what is first said in it: the browser names
  // it, and it is kept from here.
  const chat =
    (await db.chat.findUnique({ where: { id: input.chatId }, select })) ??
    ("text" in input.message
      ? await db.chat.create({ data: { id: input.chatId }, select })
      : null);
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
  // The use of a tool the reader has just allowed, which runs when the
  // model calls for it again.
  let granted: { toolName: string; input: unknown } | null = null;
  let text = "text" in input.message ? input.message.text : "";
  let parts: unknown[] = [{ type: "text", text }];
  if ("decision" in input.message && said == null) {
    const { decision } = input.message;
    const waiting = await db.chatMessage.findUnique({
      where: { id: decision.messageId },
      select: { chatId: true, parts: true },
    });
    const kept =
      waiting?.chatId === chat.id
        ? (JSON.parse(waiting.parts) as ToolPart[])
        : [];
    const part = kept.find(
      (each) =>
        each.toolCallId === decision.toolCallId &&
        each.type.startsWith("tool-") &&
        toolApprovalOf(each.output) === "pending",
    );
    if (part == null) {
      return { ok: false, failure: { kind: "notPending" } };
    }
    const toolName = part.type.slice("tool-".length);
    // A tool turned off since is not run, whatever is answered.
    const allow =
      decision.allow &&
      chatToolPermission(settings.chatTools, toolName) !== "off";
    part.output = {
      approval: allow ? "allowed" : "denied",
    } satisfies ToolApproval;
    await db.chatMessage.update({
      where: { id: decision.messageId },
      data: { parts: JSON.stringify(kept) },
    });
    granted = allow ? { toolName, input: part.input } : null;
    text = toolDecisionNote({ toolName, input: part.input, allow });
    parts = [
      { type: toolDecisionPart, data: { toolName, allow } },
      { type: "text", text },
    ];
  }
  if (said == null) {
    await db.chatMessage.create({
      data: {
        id: input.message.id,
        chatId: chat.id,
        role: "user",
        parts: JSON.stringify(parts),
      },
    });
  }
  // Also marks the conversation as the latest spoken in.
  await db.chat.update({
    where: { id: chat.id },
    data: { title: chat.title ?? chatTitle(text) },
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
    tools: permittedTools(deps.chatTools, settings.chatTools, granted),
    webSearch: settings.chatTools.webSearch === "allow",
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

type ToolPart = {
  type: string;
  toolCallId?: string;
  input?: unknown;
  output?: unknown;
};

// The tools as the reader set them: without those turned off, and with those
// that wait on the reader answering that they wait, except for the one use
// just allowed.
function permittedTools(
  tools: ChatTool[],
  permissions: Settings["chatTools"],
  granted: { toolName: string; input: unknown } | null,
): ChatTool[] {
  let grant = granted;
  return tools.flatMap((tool) => {
    const permission = chatToolPermission(permissions, tool.name);
    if (permission === "off") {
      return [];
    }
    if (permission === "allow") {
      return [tool];
    }
    return [
      {
        ...tool,
        async run(input) {
          if (
            grant?.toolName === tool.name &&
            sameToolInput(grant.input, input)
          ) {
            // Allowed once.
            grant = null;
            return tool.run(input);
          }
          return {
            ...pendingApproval,
            subject: (await tool.subject?.(input)) ?? null,
          };
        },
      },
    ];
  });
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
