import type { UIMessage } from "ai";
import type { AiModel } from "@/domain/ai-model";
import { historyPieces } from "@/domain/chat-history";
import type { TokenUsage } from "@/domain/usage";
import type { ChatResponder, ChatTool } from "@/ports/chat-responder";

type Config = {
  apiKey: string;
  // How many times the model may turn to its tools for one reply.
  // Keeps the work going after the response has been handed over.
  keepAlive: (work: Promise<unknown>) => void;
};

// Talks to OpenAI's Responses API itself and writes the AI SDK's UI message
// stream by hand, where the SDK's own server side would do both. The SDK
// checks and reshapes every piece of a streamed reply through several stages,
// which cost one reply over a second of CPU time on Workers: more than a
// Worker on the free plan may spend. Here a piece is read once and passed on.
// The browser still reads the stream with the SDK.
export function createOpenAIChatResponder(config: Config): ChatResponder {
  return {
    async respond({
      model,
      system,
      messages,
      tools,
      webSearch,
      maxSteps,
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
            config,
            model,
            system,
            messages,
            tools,
            webSearch,
            maxSteps,
            write,
            usage,
          });
          write([{ type: "finish" }]);
        } catch (error) {
          console.error("openai chat", error);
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

// As the AI SDK's own responses carry them: what tells its reader in the
// browser how to read the stream.
const streamHeaders = {
  "content-type": "text/event-stream",
  "cache-control": "no-cache",
  "x-vercel-ai-ui-message-stream": "v1",
  "x-accel-buffering": "no",
};

// A piece of the AI SDK's UI message stream.
type Chunk =
  | { type: "start"; messageId: string }
  | { type: "start-step" | "finish-step" | "finish" }
  | { type: "text-start" | "text-end"; id: string }
  | { type: "text-delta"; id: string; delta: string }
  | {
      type: "tool-input-start";
      toolCallId: string;
      toolName: string;
      providerExecuted?: boolean;
    }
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

// A part of the reply as it is kept and shown: what the SDK's reader in the
// browser makes of the same chunks.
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

type FunctionCall = { callId: string; name: string; arguments: string };

// Asks for the reply, running the tools the model turns to and asking again
// with what they gave, until it has answered or has turned to them too often.
async function reply(args: {
  config: Config;
  model: AiModel;
  system: string;
  messages: UIMessage[];
  tools: ChatTool[];
  webSearch: boolean;
  maxSteps: number;
  write: (chunks: Chunk[]) => void;
  usage: TokenUsage;
}): Promise<void> {
  const { config, write } = args;
  const tools = [
    // Run by OpenAI, not here: the model searches the web and reads pages
    // itself, and names the pages it drew on.
    ...(args.webSearch ? [{ type: "web_search" }] : []),
    ...args.tools.map((tool) => ({
      type: "function",
      name: tool.name,
      description: tool.description,
      parameters: tool.parameters,
      strict: true,
    })),
  ];
  // What was said so far, with what the tools gave along the way: told the
  // same each turn, it is also what OpenAI reads from its cache.
  let input: unknown[] = args.messages.flatMap((message) =>
    message.role === "system"
      ? []
      : historyPieces(message).flatMap((piece): unknown[] =>
          piece.kind === "text"
            ? [{ role: message.role, content: piece.text }]
            : [
                {
                  type: "function_call",
                  call_id: piece.callId,
                  name: piece.name,
                  arguments: JSON.stringify(piece.input),
                },
                {
                  type: "function_call_output",
                  call_id: piece.callId,
                  output: piece.output,
                },
              ],
        ),
  );
  // What OpenAI keeps of the steps so far, which the next one continues.
  let previous: string | null = null;
  for (let step = 0; step < args.maxSteps; step++) {
    const response = await fetch("https://api.openai.com/v1/responses", {
      method: "POST",
      headers: {
        authorization: `Bearer ${config.apiKey}`,
        "content-type": "application/json",
      },
      body: JSON.stringify({
        model: args.model.name,
        stream: true,
        // Padding that hides the length of each piece, of no use here.
        stream_options: { include_obfuscation: false },
        reasoning: { effort: "low" },
        instructions: args.system,
        tools,
        input,
        ...(previous == null ? {} : { previous_response_id: previous }),
      }),
    });
    if (!response.ok || response.body == null) {
      throw new Error(
        `OpenAI answered ${response.status}: ${(await response.text()).slice(0, 500)}`,
      );
    }
    write([{ type: "start-step" }]);
    const calls: FunctionCall[] = [];
    const sources = new Set<string>();
    for await (const events of serverEvents(response.body)) {
      const chunks: Chunk[] = [];
      for (const event of events) {
        const id = stepEvent(event, chunks, calls, sources, args.usage);
        previous = id ?? previous;
      }
      write(chunks);
    }
    write([{ type: "finish-step" }]);
    if (calls.length === 0) {
      return;
    }
    input = [];
    for (const call of calls) {
      const output = await run(args.tools, call);
      write([
        { type: "tool-output-available", toolCallId: call.callId, output },
      ]);
      input.push({
        type: "function_call_output",
        call_id: call.callId,
        output: JSON.stringify(output),
      });
    }
  }
}

async function run(tools: ChatTool[], call: FunctionCall): Promise<unknown> {
  const tool = tools.find((candidate) => candidate.name === call.name);
  if (tool == null) {
    return { error: "No such tool." };
  }
  let given: unknown;
  try {
    given = JSON.parse(call.arguments);
  } catch {
    given = {};
  }
  try {
    return await tool.run(given);
  } catch (error) {
    // Told to the model, which can say so or try otherwise.
    console.error("chat tool", call.name, error);
    return { error: "The tool failed." };
  }
}

type ServerEvent = { type: string; data: string };

// The events of a response that streams them, in the groups they arrive in:
// what one read of the network gave is passed on at once.
async function* serverEvents(
  body: ReadableStream<Uint8Array>,
): AsyncGenerator<ServerEvent[]> {
  const decoder = new TextDecoder();
  let pending = "";
  const reader = body.getReader();
  for (;;) {
    const { done, value } = await reader.read();
    if (done) {
      return;
    }
    pending += decoder.decode(value, { stream: true });
    const blocks = pending.split("\n\n");
    pending = blocks.pop() ?? "";
    const events = blocks.flatMap((block): ServerEvent[] => {
      const type = /^event: (.+)$/m.exec(block)?.[1];
      const data = /^data: (.+)$/m.exec(block)?.[1];
      return type == null || data == null ? [] : [{ type, data }];
    });
    if (events.length > 0) {
      yield events;
    }
  }
}

// What one event of a step means for the reply: the chunks to pass on and the
// calls of this app's tools to run. Returns the response's id when the event
// tells it. Only the events that matter are parsed.
function stepEvent(
  event: ServerEvent,
  chunks: Chunk[],
  calls: FunctionCall[],
  sources: Set<string>,
  usage: TokenUsage,
): string | null {
  switch (event.type) {
    case "response.completed": {
      const taken = (
        JSON.parse(event.data) as {
          response: {
            usage?: {
              input_tokens?: number;
              output_tokens?: number;
              input_tokens_details?: { cached_tokens?: number } | null;
            } | null;
          };
        }
      ).response.usage;
      usage.inputTokens += taken?.input_tokens ?? 0;
      usage.outputTokens += taken?.output_tokens ?? 0;
      usage.cachedInputTokens =
        (usage.cachedInputTokens ?? 0) +
        (taken?.input_tokens_details?.cached_tokens ?? 0);
      return null;
    }
    case "response.created":
      return (JSON.parse(event.data) as { response: { id: string } }).response
        .id;
    case "response.output_text.delta": {
      const { item_id, delta } = JSON.parse(event.data) as {
        item_id: string;
        delta: string;
      };
      chunks.push({ type: "text-delta", id: item_id, delta });
      return null;
    }
    case "response.output_text.annotation.added": {
      const { annotation } = JSON.parse(event.data) as {
        annotation: { type: string; url?: string; title?: string };
      };
      if (
        annotation.type === "url_citation" &&
        annotation.url != null &&
        !sources.has(annotation.url)
      ) {
        sources.add(annotation.url);
        chunks.push({
          type: "source-url",
          sourceId: `source-${sources.size}`,
          url: annotation.url,
          ...(annotation.title == null ? {} : { title: annotation.title }),
        });
      }
      return null;
    }
    case "response.output_item.added":
    case "response.output_item.done": {
      const { item } = JSON.parse(event.data) as { item: OutputItem };
      const added = event.type === "response.output_item.added";
      if (item.type === "message") {
        chunks.push({ type: added ? "text-start" : "text-end", id: item.id });
      } else if (item.type === "web_search_call") {
        const call = { toolCallId: item.id, providerExecuted: true };
        if (added) {
          chunks.push({
            type: "tool-input-start",
            toolName: "web_search",
            ...call,
          });
        } else {
          chunks.push(
            {
              type: "tool-input-available",
              toolName: "web_search",
              input: {},
              ...call,
            },
            {
              type: "tool-output-available",
              output: { action: item.action },
              ...call,
            },
          );
        }
      } else if (item.type === "function_call") {
        const call = { toolCallId: item.call_id, toolName: item.name };
        if (added) {
          chunks.push({ type: "tool-input-start", ...call });
        } else {
          let input: unknown = {};
          try {
            input = JSON.parse(item.arguments);
          } catch {
            // Run with nothing given.
          }
          chunks.push({ type: "tool-input-available", input, ...call });
          calls.push({
            callId: item.call_id,
            name: item.name,
            arguments: item.arguments,
          });
        }
      }
      return null;
    }
    case "response.failed":
    case "response.incomplete":
    case "error":
      throw new Error(`OpenAI: ${event.data.slice(0, 500)}`);
    default:
      return null;
  }
}

type OutputItem =
  | { type: "message"; id: string }
  | { type: "web_search_call"; id: string; action?: unknown }
  | { type: "function_call"; call_id: string; name: string; arguments: string }
  | { type: "reasoning" };
