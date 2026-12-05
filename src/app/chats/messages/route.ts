import { env } from "cloudflare:workers";
import { z } from "zod";
import type { Route } from "./+types/route";

// Answers in a conversation, streaming the reply. The answering is done in
// the conversation's Durable Object and its response passed on as it is: a
// reply takes far more CPU time than a request to the Worker may spend on
// the free plan, and what it spent was taken out on the pages after it.
export async function action({ params, request }: Route.ActionArgs) {
  if (!z.uuid().safeParse(params.chatId).success) {
    return new Response(null, { status: 400 });
  }
  return env.CHAT_REPLIER.get(env.CHAT_REPLIER.idFromName(params.chatId)).fetch(
    request,
  );
}
