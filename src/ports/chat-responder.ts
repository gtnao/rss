import type { UIMessage } from "ai";
import type { AiModel } from "@/domain/ai-model";
import type { TokenUsage } from "@/domain/usage";

// Something the assistant can do to answer, besides talking: look something
// up, or act in the app for the reader.
export type ChatTool = {
  name: string;
  // Tells the model what it does and when to use it.
  description: string;
  // The JSON Schema of what it is given.
  parameters: Record<string, unknown>;
  // Runs it with what the model gave, which is not to be trusted to have the
  // shape asked for. What it returns is told to the model, and kept and shown
  // with the reply.
  run(input: unknown): Promise<unknown>;
  // Names what a use of it would act on, for the reader asked to allow it,
  // where the input alone does not say.
  subject?(input: unknown): Promise<string | null>;
};

// Something that answers in a conversation. Messages are the AI SDK's UI
// messages, which is also the form they are kept and shown in.
export interface ChatResponder {
  // The reply, as an HTTP response that streams it in the AI SDK's UI message
  // stream. onFinish is called with the whole reply once it is complete,
  // whether or not anyone is still reading the stream.
  respond(args: {
    model: AiModel;
    system: string;
    messages: UIMessage[];
    tools: ChatTool[];
    // Whether the model may search the web, which its provider runs.
    webSearch: boolean;
    // How many times the model may be asked for the one reply: once, and
    // again after each round of tools.
    maxSteps: number;
    // The id the reply is to carry.
    replyId: string;
    onFinish(reply: UIMessage): Promise<void>;
    // Called once with what the model took for the reply, all its steps
    // together, when it took anything.
    onUsage(usage: TokenUsage): Promise<void>;
  }): Promise<Response>;
}
