import { getPrisma } from "@/prisma/client";

type Args = { input: { folderId: string } };

// Removes the folder. Its feeds stay, in no folder. A folder already gone is
// left so.
export async function deleteFolder({ input }: Args): Promise<void> {
  await getPrisma().folder.deleteMany({ where: { id: input.folderId } });
}
