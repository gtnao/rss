import Anthropic from "@anthropic-ai/sdk";
import type { UIMessage } from "ai";
import { historyPieces } from "@/domain/chat-history";
import type { TokenUsage } from "@/domain/usage";
import type { ChatResponder, ChatTool } from "@/ports/chat-responder";

type Config = {
  apiKey: string;
  // How many times the model may turn to its tools for one reply.
  maxSteps: number;
  // Keeps the work going after the reader has left.
  keepAlive: (work: Promise<unknown>) => void;
};

// Room for a long answer and the thinking before it. The reply is streamed,
// so a large allowance does not risk a timeout.
const maxTokens = 64_000;
// How many times the web is searched for one step of a reply.
const maxWebSearches = 5;
// How many times in a row a step is asked for again when it came back
// unreadable (a tool's input cut off, the connection dropped).
const maxStepRetries = 2;

// The models asked with a fallback: declined by a safety classifier, the
// request is answered by another model the API chooses, in the same call.
const fallbackModel = /^claude-(fable-5-[12]|opus-5|sonnet-5-5)/;

const streamHeaders = {
  "content-type": "text/event-stream",
  "cache-control": "no-cache",
  "x-vercel-ai-ui-message-stream": "v1",
};

// A piece of the AI SDK's UI message stream, which the browser reads.
type Chunk =
  | { type: "start"; messageId: string }
  | { type: "start-step" | "finish-step" | "finish" }
  | { type: "text-start" | "text-end"; id: string }
  | { type: "text-delta"; id: string; delta: string }
  | {
      type: "tool-input-available";
      toolCallId: string;
      toolName: string;
      input: unknown;
      providerExecuted?: boolean;
    }
  | {
      type: "tool-output-available";
      toolCallId: string;
      output: unknown;
      providerExecuted?: boolean;
    }
  | { type: "source-url"; sourceId: string; url: string; title?: string }
  | { type: "error"; errorText: string };

// A part of the reply as it is kept: the AI SDK's UI message parts.
type Part =
  | { type: "step-start" }
  | { type: "text"; text: string; state: "done" }
  | {
      type: `tool-${string}`;
      toolCallId: string;
      state: "input-available" | "output-available";
      input: unknown;
      output?: unknown;
      providerExecuted?: boolean;
    }
  | { type: "source-url"; sourceId: string; url: string; title?: string };

// Answers with Claude, through Anthropic's own SDK, relaying its stream to
// the browser as the AI SDK's UI message stream.
export function createAnthropicChatResponder(config: Config): ChatResponder {
  const client = new Anthropic({ apiKey: config.apiKey });
  return {
    async respond({
      model,
      system,
      messages,
      tools,
      webSearch,
      replyId,
      onFinish,
      onUsage,
    }) {
      // What the steps of the reply took, added up as each ends.
      const usage: TokenUsage = { inputTokens: 0, outputTokens: 0 };
      const encoder = new TextEncoder();
      let reader: ReadableStreamDefaultController<Uint8Array> | null = null;
      const parts: Part[] = [];
      // Writes to the reader, if still there, and keeps what makes up the
      // reply either way.
      const write = (chunks: Chunk[]) => {
        if (chunks.length === 0) {
          return;
        }
        for (const chunk of chunks) {
          keep(parts, chunk);
        }
        try {
          reader?.enqueue(
            encoder.encode(
              chunks
                .map((chunk) => `data: ${JSON.stringify(chunk)}\n\n`)
                .join(""),
            ),
          );
        } catch {
          reader = null;
        }
      };
      const work = async () => {
        write([{ type: "start", messageId: replyId }]);
        try {
          await reply({
            client,
            maxSteps: config.maxSteps,
            model: model.name,
            system,
            messages,
            tools,
            webSearch,
            write,
            usage,
          });
          write([{ type: "finish" }]);
        } catch (error) {
          console.error("anthropic chat", error);
          write([{ type: "error", errorText: "The reply could not be made." }]);
        }
        try {
          reader?.enqueue(encoder.encode("data: [DONE]\n\n"));
          reader?.close();
        } catch {
          // The reader has left.
        }
        // Taken whether or not the reply came to anything.
        if (usage.inputTokens + usage.outputTokens > 0) {
          await onUsage(usage);
        }
        // What was said before a failure is still kept.
        if (parts.some((part) => part.type === "text")) {
          await onFinish({
            id: replyId,
            role: "assistant",
            parts: parts as UIMessage["parts"],
          });
        }
      };
      const body = new ReadableStream<Uint8Array>({
        start(controller) {
          reader = controller;
          // The reply is finished and kept even if the reader leaves.
          config.keepAlive(work());
        },
        cancel() {
          reader = null;
        },
      });
      return new Response(body, { headers: streamHeaders });
    },
  };
}

function keep(parts: Part[], chunk: Chunk): void {
  switch (chunk.type) {
    case "start-step":
      parts.push({ type: "step-start" });
      return;
    case "text-start":
      parts.push({ type: "text", text: "", state: "done" });
      return;
    case "text-delta": {
      // The text begun last, which need not be the last part: the pages a
      // text cites are named while it is still being written.
      const text = parts.filter((part) => part.type === "text").at(-1);
      if (text != null) {
        text.text += chunk.delta;
      }
      return;
    }
    case "tool-input-available":
      parts.push({
        type: `tool-${chunk.toolName}`,
        toolCallId: chunk.toolCallId,
        state: "input-available",
        input: chunk.input,
        ...(chunk.providerExecuted ? { providerExecuted: true } : {}),
      });
      return;
    case "tool-output-available": {
      const call = parts.find(
        (part) => "toolCallId" in part && part.toolCallId === chunk.toolCallId,
      );
      if (call != null && "toolCallId" in call) {
        call.state = "output-available";
        call.output = chunk.output;
      }
      return;
    }
    case "source-url":
      parts.push(chunk);
      return;
    default:
      return;
  }
}

// Asks for the reply, running the tools the model turns to and asking again
// with what they gave, until it has answered or has turned to them too often.
async function reply(args: {
  client: Anthropic;
  maxSteps: number;
  model: string;
  system: string;
  messages: UIMessage[];
  tools: ChatTool[];
  webSearch: boolean;
  write: (chunks: Chunk[]) => void;
  usage: TokenUsage;
}): Promise<void> {
  const { client, write } = args;
  const tools: Anthropic.Beta.BetaToolUnion[] = [
    // Run by Anthropic, not here: the model searches the web itself, and
    // names the pages it drew on.
    ...(args.webSearch
      ? [
          {
            type: "web_search_20260318" as const,
            name: "web_search" as const,
            max_uses: maxWebSearches,
          },
        ]
      : []),
    ...args.tools.map(
      (tool): Anthropic.Beta.BetaTool => ({
        name: tool.name,
        description: tool.description,
        input_schema: tool.parameters as Anthropic.Beta.BetaTool.InputSchema,
        // Its input is streamed as it is written, unchecked by the API: the
        // tool checks what it is given before it runs.
        eager_input_streaming: true,
      }),
    ),
  ];
  // What was said before, as text: what the tools gave then is not sent
  // again.
  const conversation = conversationOf(args.messages);
  const withFallback = fallbackModel.test(args.model);
  const cited = new Set<string>();
  let retries = 0;
  for (let step = 0; step < args.maxSteps; step += 1) {
    const stream = client.beta.messages.stream({
      model: args.model,
      max_tokens: maxTokens,
      // Kept by Anthropic for the turns that follow: the tools and what the
      // assistant is told, which every turn begins with, then the
      // conversation as far as it has come.
      system: [
        {
          type: "text",
          text: args.system,
          cache_control: { type: "ephemeral" },
        },
      ],
      tools,
      messages: withCacheMark(conversation),
      ...(withFallback
        ? { betas: ["server-side-fallback-2026-07-01"], fallbacks: "default" }
        : {}),
    });
    write([{ type: "start-step" }]);
    // The places of the text blocks of this step that are being written.
    const openTexts = new Set<number>();
    let message: Anthropic.Beta.BetaMessage;
    try {
      for await (const event of stream) {
        write(stepChunks(event, step, openTexts, cited));
      }
      message = await stream.finalMessage();
      retries = 0;
      // What the model read counts whether or not it was read from a cache.
      args.usage.inputTokens +=
        message.usage.input_tokens +
        (message.usage.cache_read_input_tokens ?? 0) +
        (message.usage.cache_creation_input_tokens ?? 0);
      args.usage.cachedInputTokens =
        (args.usage.cachedInputTokens ?? 0) +
        (message.usage.cache_read_input_tokens ?? 0);
      args.usage.outputTokens += message.usage.output_tokens;
    } catch (error) {
      // A tool's input that could not be read, or a dropped connection, is
      // worth asking for again. What the API itself refused is not.
      if (error instanceof Anthropic.APIError || retries >= maxStepRetries) {
        throw error;
      }
      retries += 1;
      step -= 1;
      continue;
    }
    for (const block of message.content) {
      if (block.type === "server_tool_use" && block.name === "web_search") {
        const input = block.input as { query?: unknown };
        write([
          {
            type: "tool-input-available",
            toolCallId: block.id,
            toolName: "web_search",
            input: {},
            providerExecuted: true,
          },
          {
            type: "tool-output-available",
            toolCallId: block.id,
            // In the shape the page reads what was searched for from.
            output: { action: { type: "search", query: input.query } },
            providerExecuted: true,
          },
        ]);
      }
    }
    conversation.push({ role: "assistant", content: message.content });
    // A turn the API paused part way through its own tools is sent back as
    // it is, to be gone on with.
    if (message.stop_reason === "pause_turn") {
      write([{ type: "finish-step" }]);
      continue;
    }
    // Declined, or cut off: a tool's input may be cut off with it, so none
    // is run.
    if (message.stop_reason !== "tool_use") {
      write([{ type: "finish-step" }]);
      if (message.stop_reason === "refusal") {
        throw new Error("The model declined to answer.");
      }
      return;
    }
    const results: Anthropic.Beta.BetaToolResultBlockParam[] = [];
    for (const block of message.content) {
      if (block.type !== "tool_use") {
        continue;
      }
      write([
        {
          type: "tool-input-available",
          toolCallId: block.id,
          toolName: block.name,
          input: block.input,
        },
      ]);
      const output = await run(args.tools, block.name, block.input);
      write([{ type: "tool-output-available", toolCallId: block.id, output }]);
      results.push({
        type: "tool_result",
        tool_use_id: block.id,
        content: JSON.stringify(output ?? null),
      });
    }
    write([{ type: "finish-step" }]);
    // All in one message, as the API expects of calls made together.
    conversation.push({ role: "user", content: results });
  }
}

// What a piece of the model's stream is to the browser: the text as it is
// written, and the pages it cites.
function stepChunks(
  event: Anthropic.Beta.BetaRawMessageStreamEvent,
  step: number,
  openTexts: Set<number>,
  cited: Set<string>,
): Chunk[] {
  // Told apart from the texts of other steps, whose blocks are numbered
  // from the start again.
  const id = `text-${step}-${"index" in event ? event.index : 0}`;
  switch (event.type) {
    case "content_block_start":
      if (event.content_block.type === "text") {
        openTexts.add(event.index);
        return [{ type: "text-start", id }];
      }
      return [];
    case "content_block_delta":
      if (event.delta.type === "text_delta") {
        return [{ type: "text-delta", id, delta: event.delta.text }];
      }
      if (event.delta.type === "citations_delta") {
        const citation = event.delta.citation;
        if (
          citation.type !== "web_search_result_location" ||
          cited.has(citation.url)
        ) {
          return [];
        }
        cited.add(citation.url);
        return [
          {
            type: "source-url",
            sourceId: `source-${cited.size}`,
            url: citation.url,
            ...(citation.title == null ? {} : { title: citation.title }),
          },
        ];
      }
      return [];
    case "content_block_stop":
      // Only texts were begun here: the end of any other block is nothing
      // to the browser.
      return openTexts.delete(event.index) ? [{ type: "text-end", id }] : [];
    default:
      return [];
  }
}

async function run(
  tools: ChatTool[],
  name: string,
  input: unknown,
): Promise<unknown> {
  const tool = tools.find((candidate) => candidate.name === name);
  if (tool == null) {
    return { error: "No such tool." };
  }
  try {
    return await tool.run(input);
  } catch (error) {
    // Told to the model, which can say so or try otherwise.
    console.error("chat tool", name, error);
    return { error: "The tool failed." };
  }
}

// What was said so far as Anthropic takes it, with what the tools gave along
// the way: a use of a tool closes the assistant's turn, and what it gave
// comes back as the user's.
function conversationOf(
  messages: UIMessage[],
): Anthropic.Beta.BetaMessageParam[] {
  const conversation: Anthropic.Beta.BetaMessageParam[] = [];
  for (const message of messages) {
    if (message.role === "system") {
      continue;
    }
    const pieces = historyPieces(message);
    if (message.role === "user") {
      const text = pieces
        .flatMap((piece) => (piece.kind === "text" ? [piece.text] : []))
        .join("\n\n");
      if (text !== "") {
        conversation.push({ role: "user", content: text });
      }
      continue;
    }
    let said: Anthropic.Beta.BetaContentBlockParam[] = [];
    let given: Anthropic.Beta.BetaToolResultBlockParam[] = [];
    const close = () => {
      if (said.length > 0) {
        conversation.push({ role: "assistant", content: said });
      }
      if (given.length > 0) {
        conversation.push({ role: "user", content: given });
      }
      said = [];
      given = [];
    };
    for (const piece of pieces) {
      if (piece.kind === "text") {
        // Words after a tool was used belong to the next turn.
        if (given.length > 0) {
          close();
        }
        said.push({ type: "text", text: piece.text });
      } else {
        said.push({
          type: "tool_use",
          id: piece.callId,
          name: piece.name,
          input: piece.input,
        });
        given.push({
          type: "tool_result",
          tool_use_id: piece.callId,
          content: piece.output,
        });
      }
    }
    close();
  }
  return conversation;
}

// The conversation with its last block marked to be kept, so that the next
// turn reads all of it from the cache.
function withCacheMark(
  conversation: Anthropic.Beta.BetaMessageParam[],
): Anthropic.Beta.BetaMessageParam[] {
  const last = conversation.at(-1);
  if (last == null || (last.role !== "user" && last.role !== "assistant")) {
    return conversation;
  }
  const blocks: Anthropic.Beta.BetaContentBlockParam[] =
    typeof last.content === "string"
      ? [{ type: "text", text: last.content }]
      : [...last.content];
  const end = blocks.at(-1);
  if (
    end == null ||
    (end.type !== "text" &&
      end.type !== "tool_result" &&
      end.type !== "tool_use")
  ) {
    return conversation;
  }
  return [
    ...conversation.slice(0, -1),
    {
      role: last.role,
      content: [
        ...blocks.slice(0, -1),
        { ...end, cache_control: { type: "ephemeral" } },
      ],
    },
  ];
}
