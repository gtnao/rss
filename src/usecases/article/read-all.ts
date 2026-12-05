import { getPrisma } from "@/prisma/client";

type MarkArgs = {
  // Every article, or those of one feed, or of the feeds of one folder.
  input: { feedId: string | null; folderId: string | null };
};

// Marks every unread article in the scope read. All are marked as of the same
// moment, which is what names them when the marking is undone.
export async function markAllArticlesRead({
  input,
}: MarkArgs): Promise<{ markedAt: Date; count: number }> {
  const db = getPrisma();
  const unread = await db.article.findMany({
    where: {
      read: { is: null },
      ...(input.feedId != null
        ? { entries: { some: { feedId: input.feedId } } }
        : input.folderId != null
          ? { entries: { some: { feed: { folderId: input.folderId } } } }
          : {}),
    },
    select: { id: true },
  });
  const markedAt = new Date();
  if (unread.length > 0) {
    await db.articleRead.createMany({
      data: unread.map((article) => ({
        articleId: article.id,
        createdAt: markedAt,
      })),
    });
  }
  return { markedAt, count: unread.length };
}

type UndoArgs = { input: { markedAt: Date } };

// Takes back one marking of all: the articles it marked are unread again,
// and those read before or since stay read.
export async function undoMarkAllArticlesRead({
  input,
}: UndoArgs): Promise<void> {
  await getPrisma().articleRead.deleteMany({
    where: { createdAt: input.markedAt },
  });
}
