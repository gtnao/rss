import { DurableObject } from "cloudflare:workers";

// Where a conversation is answered: one object for each conversation, given
// the reader's message as the Worker received it.
export class ChatReplier extends DurableObject<Env> {
  async fetch(request: Request): Promise<Response> {
    const chatId = this.ctx.id.name;
    if (chatId == null) {
      return new Response(null, { status: 400 });
    }
    // Loaded when a conversation is answered, not as the Worker starts.
    const { replyInChat } = await import("@/app/chats/_helpers/reply");
    return replyInChat(chatId, request);
  }
}
