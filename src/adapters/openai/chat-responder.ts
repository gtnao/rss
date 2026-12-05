import { createOpenAI } from "@ai-sdk/openai";
import { convertToModelMessages, stepCountIs, streamText, tool } from "ai";
import { z } from "zod";
import type { ChatResponder } from "@/ports/chat-responder";

type Config = {
  apiKey: string;
  model: string;
  // How many times the model may turn to its tools for one reply.
  maxSteps: number;
  // Keeps the work going after the response has been handed over.
  keepAlive: (work: Promise<unknown>) => void;
};

export function createOpenAIChatResponder(config: Config): ChatResponder {
  const openai = createOpenAI({ apiKey: config.apiKey });
  return {
    async respond({ system, messages, tools, replyId, onFinish }) {
      const result = streamText({
        model: openai(config.model),
        system,
        messages: await convertToModelMessages(messages),
        tools: {
          // Run by OpenAI, not here: the model searches the web and reads
          // pages itself, and names the pages it drew on.
          web_search: openai.tools.webSearch(),
          searchArticles: tool({
            description:
              "Find the reader's articles whose title or excerpt has every word given, newest first. With no words, list the latest articles.",
            inputSchema: z.object({
              query: z
                .string()
                .describe("Words separated by spaces. May be empty."),
            }),
            execute: ({ query }) => tools.searchArticles({ query }),
          }),
          getArticle: tool({
            description: "Read one of the reader's articles in full.",
            inputSchema: z.object({
              articleId: z.string().describe("The article's id."),
            }),
            execute: async ({ articleId }) =>
              (await tools.getArticle({ articleId })) ?? {
                error: "No such article.",
              },
          }),
        },
        stopWhen: stepCountIs(config.maxSteps),
        providerOptions: { openai: { reasoningEffort: "low" } },
        onError: ({ error }) => console.error("openai chat", error),
      });
      // The reply is finished and kept even if the reader leaves.
      config.keepAlive(Promise.resolve(result.consumeStream()));
      return result.toUIMessageStreamResponse({
        originalMessages: messages,
        // The pages a web search drew on.
        sendSources: true,
        generateMessageId: () => replyId,
        onFinish: ({ responseMessage }) => onFinish(responseMessage),
      });
    },
  };
}
