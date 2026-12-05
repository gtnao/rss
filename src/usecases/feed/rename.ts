import { feedNameLength } from "@/domain/feed";
import { getPrisma } from "@/prisma/client";
import type { UsecaseResult } from "@/usecases/_helpers/result";

type Args = {
  // Null, or nothing but spaces, gives the feed back its own title.
  input: { feedId: string; name: string | null };
};

type Result = UsecaseResult<{ kind: "notFound" }>;

export async function renameFeed({ input }: Args): Promise<Result> {
  const name = input.name?.trim().slice(0, feedNameLength.max) ?? "";
  const { count } = await getPrisma().feed.updateMany({
    where: { id: input.feedId },
    data: { name: name === "" ? null : name },
  });
  return count === 0
    ? { ok: false, failure: { kind: "notFound" } }
    : { ok: true };
}
