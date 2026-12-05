import { getPrisma } from "@/prisma/client";

type Args = { input: { markedAt: Date } };

// Takes back one marking of all: the articles it marked are unread again,
// and those read before or since stay read.
export async function undoMarkAllArticlesRead({ input }: Args): Promise<void> {
  await getPrisma().articleRead.deleteMany({
    where: { createdAt: input.markedAt },
  });
}
