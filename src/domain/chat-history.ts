import type { UIMessage } from "ai";

// What a tool gave is told again in later turns no longer than this.
const keptOutputLength = 6_000;

// A piece of a message as a model is told it again: words, or a use of one
// of the app's tools with what it gave.
export type HistoryPiece =
  | { kind: "text"; text: string }
  | {
      kind: "tool";
      callId: string;
      name: string;
      input: unknown;
      output: string;
    };

// The pieces of a kept message, in order. Searches of the web, which the
// provider ran and whose results are not kept, are left out, as are uses of
// tools that never finished.
export function historyPieces(message: UIMessage): HistoryPiece[] {
  return message.parts.flatMap((part): HistoryPiece[] => {
    if (part.type === "text") {
      return part.text.trim() === "" ? [] : [{ kind: "text", text: part.text }];
    }
    if (!part.type.startsWith("tool-") || part.type === "tool-web_search") {
      return [];
    }
    const use = part as {
      toolCallId?: string;
      state?: string;
      input?: unknown;
      output?: unknown;
    };
    if (use.toolCallId == null || use.state !== "output-available") {
      return [];
    }
    return [
      {
        kind: "tool",
        callId: use.toolCallId,
        name: part.type.slice("tool-".length),
        input: use.input ?? {},
        output: JSON.stringify(use.output ?? null).slice(0, keptOutputLength),
      },
    ];
  });
}

// The parts of a reply as they are kept: without the text of the articles
// the assistant read to write it. A reply would otherwise weigh as much as
// all it read, each time the conversation is opened or continued. The
// assistant reads an article again when it needs it again.
export function keptParts(parts: UIMessage["parts"]): UIMessage["parts"] {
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
