import { getPrisma } from "@/prisma/client";
import type { UsecaseResult } from "@/usecases/_helpers/result";

type Args = {
  // Null has the feed follow the setting for all feeds.
  input: { feedId: string; intervalMinutes: number | null };
};

type Result = UsecaseResult<{ kind: "notFound" }>;

// Sets how often the feed is fetched on schedule.
export async function scheduleFeed({ input }: Args): Promise<Result> {
  const { count } = await getPrisma().feed.updateMany({
    where: { id: input.feedId },
    data: { fetchIntervalMinutes: input.intervalMinutes },
  });
  return count === 0
    ? { ok: false, failure: { kind: "notFound" } }
    : { ok: true };
}
