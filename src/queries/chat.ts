import type { Database } from "@/prisma/client";

// The conversations in which something was said, latest first: all of them,
// or those about one article.
export async function listChats(
  db: Database,
  input: { articleId?: string } = {},
) {
  return db.chat.findMany({
    where: {
      messages: { some: {} },
      ...(input.articleId == null ? {} : { articleId: input.articleId }),
    },
    select: {
      id: true,
      title: true,
      updatedAt: true,
      article: { select: { id: true, title: true } },
    },
    orderBy: [{ updatedAt: "desc" }, { id: "desc" }],
    take: 200,
  });
}

export async function findChat(db: Database, input: { id: string }) {
  return db.chat.findUnique({
    where: { id: input.id },
    select: {
      id: true,
      title: true,
      article: { select: { id: true, title: true } },
      messages: {
        select: { id: true, role: true, parts: true },
        orderBy: [{ createdAt: "asc" }, { id: "asc" }],
      },
    },
  });
}
