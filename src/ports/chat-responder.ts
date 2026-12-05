import type { UIMessage } from "ai";

// What the assistant can do to answer, besides talking.
export type ChatTools = {
  searchArticles(args: { query: string }): Promise<
    {
      id: string;
      title: string;
      url: string;
      excerpt: string | null;
      publishedAt: Date | null;
      feedTitle: string | null;
    }[]
  >;
  // Null for an article that does not exist.
  getArticle(args: { articleId: string }): Promise<{
    title: string;
    url: string;
    // Null when its content could not be fetched.
    content: string | null;
  } | null>;
};

// Something that answers in a conversation. Messages are the AI SDK's UI
// messages, which is also the form they are kept and shown in.
export interface ChatResponder {
  // The reply, as an HTTP response that streams it in the AI SDK's UI message
  // stream. onFinish is called with the whole reply once it is complete,
  // whether or not anyone is still reading the stream.
  respond(args: {
    system: string;
    messages: UIMessage[];
    tools: ChatTools;
    // The id the reply is to carry.
    replyId: string;
    onFinish(reply: UIMessage): Promise<void>;
  }): Promise<Response>;
}
