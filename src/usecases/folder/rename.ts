import { folderName } from "@/domain/folder";
import { getPrisma } from "@/prisma/client";
import type { UsecaseResult } from "@/usecases/_helpers/result";

type Args = { input: { folderId: string; name: string } };

type Result = UsecaseResult<{ kind: "notFound" } | { kind: "invalidName" }>;

export async function renameFolder({ input }: Args): Promise<Result> {
  const name = folderName(input.name);
  if (name === "") {
    return { ok: false, failure: { kind: "invalidName" } };
  }
  const { count } = await getPrisma().folder.updateMany({
    where: { id: input.folderId },
    data: { name },
  });
  return count === 0
    ? { ok: false, failure: { kind: "notFound" } }
    : { ok: true };
}
