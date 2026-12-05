import type { AutomationKind } from "@/domain/settings";
import { getPrisma } from "@/prisma/client";
import type { UsecaseResult } from "@/usecases/_helpers/result";

type Args = {
  input: { feedId: string; kind: AutomationKind; on: boolean };
};

type Result = UsecaseResult<{ kind: "notFound" }>;

// Sets whether the feed's articles are translated, or summarized, as they
// arrive. The articles it already has stay as they are.
export async function automateFeed({ input }: Args): Promise<Result> {
  const { count } = await getPrisma().feed.updateMany({
    where: { id: input.feedId },
    data:
      input.kind === "translate"
        ? { autoTranslate: input.on }
        : { autoSummarize: input.on },
  });
  return count === 0
    ? { ok: false, failure: { kind: "notFound" } }
    : { ok: true };
}
