import { getPrisma } from "@/prisma/client";

type Args = {
  // The folders in the order they are to stand in.
  input: { folderIds: string[] };
};

// Puts the folders in the order given. One left out keeps its position, and
// one that is gone is passed over.
export async function reorderFolders({ input }: Args): Promise<void> {
  const db = getPrisma();
  for (const [index, id] of input.folderIds.entries()) {
    await db.folder.updateMany({
      where: { id },
      data: { position: index + 1 },
    });
  }
}
