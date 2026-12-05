import { getPrisma } from "@/prisma/client";
import type { UsecaseResult } from "@/usecases/_helpers/result";

type Args = {
  input: {
    // Null for the feeds in no folder.
    folderId: string | null;
    // Every feed that is to be there, in the order they are to stand in.
    feedIds: string[];
  };
};

type Result = UsecaseResult<{ kind: "notFound" }>;

// Puts the feeds in the folder, or in none, in the order given: both how a
// feed is moved to a folder and how the feeds of one are put in order. A feed
// that is gone is passed over. Running it again changes nothing.
export async function arrangeFeeds({ input }: Args): Promise<Result> {
  const db = getPrisma();
  if (input.folderId != null) {
    const folder = await db.folder.findUnique({
      where: { id: input.folderId },
      select: { id: true },
    });
    if (folder == null) {
      return { ok: false, failure: { kind: "notFound" } };
    }
  }
  for (const [index, id] of input.feedIds.entries()) {
    await db.feed.updateMany({
      where: { id },
      data: { folderId: input.folderId, position: index + 1 },
    });
  }
  return { ok: true };
}
