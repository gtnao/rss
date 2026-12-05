import { getPrisma } from "@/prisma/client";
import type { UsecaseResult } from "@/usecases/_helpers/result";

type Args = {
  // Null takes the feed out of its folder.
  input: { feedId: string; folderId: string | null };
};

type Result = UsecaseResult<{ kind: "notFound" }>;

// Puts the feed in the folder, after the feeds already there. A feed already
// there stays where it stands.
export async function moveFeed({ input }: Args): Promise<Result> {
  const db = getPrisma();
  const [feed, folder] = await Promise.all([
    db.feed.findUnique({
      where: { id: input.feedId },
      select: { id: true, folderId: true },
    }),
    input.folderId == null
      ? null
      : db.folder.findUnique({
          where: { id: input.folderId },
          select: { id: true },
        }),
  ]);
  if (feed == null || (input.folderId != null && folder == null)) {
    return { ok: false, failure: { kind: "notFound" } };
  }
  if (feed.folderId === input.folderId) {
    return { ok: true };
  }
  const last = await db.feed.aggregate({
    where: { folderId: input.folderId },
    _max: { position: true },
  });
  await db.feed.update({
    where: { id: feed.id },
    data: {
      folderId: input.folderId,
      position: (last._max.position ?? 0) + 1,
    },
  });
  return { ok: true };
}
