import type { AutomationKind } from "@/domain/settings";
import type { ArticleFetchQueue } from "@/ports/article-fetch-queue";
import { getPrisma } from "@/prisma/client";
import type { UsecaseResult } from "@/usecases/_helpers/result";

type Args = {
  deps: { articleFetchQueue: ArticleFetchQueue };
  input: { feedId: string; kind: AutomationKind };
};

type Result = UsecaseResult<{ kind: "notFound" }, { count: number }>;

// How many articles one asking takes, newest first. Each is a job of its
// own on the queue, and the free plan allows a queue only so many operations
// a day: what is left is taken by asking again.
const catchUpLimit = 300;

// Has the articles a feed already holds translated, or summarized: the ones
// that are not yet, as jobs on the queue. What arrives later is the feed's
// own setting's to decide.
export async function catchUpFeed({ deps, input }: Args): Promise<Result> {
  const db = getPrisma();
  const feed = await db.feed.findUnique({
    where: { id: input.feedId },
    select: { id: true },
  });
  if (feed == null) {
    return { ok: false, failure: { kind: "notFound" } };
  }
  const articles = await db.article.findMany({
    where: {
      entries: { some: { feedId: feed.id } },
      ...(input.kind === "translate"
        ? { translation: null }
        : { summary: null }),
    },
    orderBy: { createdAt: "desc" },
    take: catchUpLimit,
    select: { id: true },
  });
  if (articles.length > 0) {
    await deps.articleFetchQueue.enqueue({
      jobs: articles.map((article) => ({
        articleId: article.id,
        task: input.kind,
        asked: true,
      })),
    });
  }
  return { ok: true, count: articles.length };
}
