import { getPrisma } from "@/prisma/client";
import type { UsecaseResult } from "@/usecases/_helpers/result";

type Args = {
  // The article the conversation is about. Null for one about anything.
  input: { articleId: string | null };
};

type Result = UsecaseResult<{ kind: "articleNotFound" }, { chatId: string }>;

export async function createChat({ input }: Args): Promise<Result> {
  const db = getPrisma();
  if (input.articleId != null) {
    const article = await db.article.findUnique({
      where: { id: input.articleId },
      select: { id: true },
    });
    if (article == null) {
      return { ok: false, failure: { kind: "articleNotFound" } };
    }
  }
  const chat = await db.chat.create({
    data: { articleId: input.articleId },
    select: { id: true },
  });
  return { ok: true, chatId: chat.id };
}
