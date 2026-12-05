import { getPrisma } from "@/prisma/client";

type Args = { input: { articleIds: string[]; read: boolean } };

// Marks the articles read or unread. Those already so, and those that do not
// exist, are left as they are.
export async function markArticlesRead({ input }: Args): Promise<void> {
  const db = getPrisma();
  if (!input.read) {
    await db.articleRead.deleteMany({
      where: { articleId: { in: input.articleIds } },
    });
    return;
  }
  const unread = await db.article.findMany({
    where: { id: { in: input.articleIds }, read: { is: null } },
    select: { id: true },
  });
  if (unread.length > 0) {
    await db.articleRead.createMany({
      data: unread.map((article) => ({ articleId: article.id })),
    });
  }
}
