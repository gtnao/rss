import { folderName } from "@/domain/folder";
import { getPrisma } from "@/prisma/client";
import type { UsecaseResult } from "@/usecases/_helpers/result";

type Args = {
  // With a feed, the folder is made with that feed in it.
  input: { name: string; feedId: string | null };
};

type Result = UsecaseResult<{ kind: "invalidName" }, { folderId: string }>;

// Makes a folder, after the others.
export async function createFolder({ input }: Args): Promise<Result> {
  const name = folderName(input.name);
  if (name === "") {
    return { ok: false, failure: { kind: "invalidName" } };
  }
  const db = getPrisma();
  const last = await db.folder.aggregate({ _max: { position: true } });
  const folder = await db.folder.create({
    data: { name, position: (last._max.position ?? 0) + 1 },
    select: { id: true },
  });
  if (input.feedId != null) {
    // The first in the folder. A feed that is gone is left out.
    await db.feed.updateMany({
      where: { id: input.feedId },
      data: { folderId: folder.id, position: 1 },
    });
  }
  return { ok: true, folderId: folder.id };
}
