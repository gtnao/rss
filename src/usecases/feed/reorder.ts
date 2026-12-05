import { getPrisma } from "@/prisma/client";

type Args = {
  // The feeds of one folder, or those in none, in the order they are to
  // stand in.
  input: { feedIds: string[] };
};

// Puts the feeds in the order given among themselves. One that is gone is
// passed over.
export async function reorderFeeds({ input }: Args): Promise<void> {
  const db = getPrisma();
  for (const [index, id] of input.feedIds.entries()) {
    await db.feed.updateMany({ where: { id }, data: { position: index + 1 } });
  }
}
