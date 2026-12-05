import { v7 as uuidv7 } from "uuid";
import {
  cosine,
  decodeVector,
  encodeVector,
  storyText,
  storyThreshold,
  storyWindowDays,
} from "@/domain/story";
import type { TextEmbedder } from "@/ports/text-embedder";
import { getPrisma } from "@/prisma/client";
import type { UsecaseResult } from "@/usecases/_helpers/result";
import { recordUsage } from "@/usecases/_helpers/usage";

type Args = {
  deps: { textEmbedder: TextEmbedder };
  input: {
    now: Date;
    // As many articles as are taken in one run. Run again, it takes the
    // next.
    limit: number;
  };
};

type Result = UsecaseResult<{ kind: "unavailable" }, { groupedCount: number }>;

const dayMs = 24 * 60 * 60 * 1_000;

// Finds, for the new articles, those of other feeds that tell the same
// story, and names the story they share. An article is matched once, when
// it is new, against those of the last days.
export async function groupStories({ deps, input }: Args): Promise<Result> {
  const db = getPrisma();
  const since = new Date(input.now.getTime() - storyWindowDays * dayMs);
  // What is too old to be matched with anything is not kept.
  await db.articleVector.deleteMany({ where: { createdAt: { lt: since } } });
  const fresh = await db.article.findMany({
    where: {
      createdAt: { gt: since },
      vector: { is: null },
      // What a feed brought, not what the reader clipped themselves.
      entries: { some: {} },
    },
    select: { id: true, title: true, excerpt: true },
    orderBy: { id: "asc" },
    take: input.limit,
  });
  if (fresh.length === 0) {
    return { ok: true, groupedCount: 0 };
  }
  const embedded = await deps.textEmbedder.embed({
    texts: fresh.map(storyText),
  });
  if (embedded == null) {
    return { ok: false, failure: { kind: "unavailable" } };
  }
  await recordUsage({
    purpose: "stories",
    provider: embedded.provider,
    model: embedded.model,
    automatic: true,
    tokens: { inputTokens: embedded.inputTokens, outputTokens: 0 },
  });
  const known = (
    await db.articleVector.findMany({
      select: {
        vector: true,
        article: {
          select: {
            id: true,
            storyId: true,
            entries: { select: { feedId: true } },
          },
        },
      },
    })
  ).map((each) => ({
    id: each.article.id,
    storyId: each.article.storyId,
    feedIds: each.article.entries.map((entry) => entry.feedId),
    vector: decodeVector(each.vector),
  }));
  const feedsOf = new Map(
    (
      await db.feedEntry.findMany({
        where: { articleId: { in: fresh.map((article) => article.id) } },
        select: { articleId: true, feedId: true },
      })
    ).reduce(
      (byArticle, entry) =>
        byArticle.set(entry.articleId, [
          ...(byArticle.get(entry.articleId) ?? []),
          entry.feedId,
        ]),
      new Map<string, string[]>(),
    ),
  );
  let groupedCount = 0;
  for (const [index, article] of fresh.entries()) {
    const encoded = encodeVector(embedded.vectors[index] ?? []);
    const vector = decodeVector(encoded);
    const feedIds = feedsOf.get(article.id) ?? [];
    // The closest article of another feed: a feed does not tell a story
    // twice, but returns to its subjects.
    let closest: { match: (typeof known)[number]; closeness: number } | null =
      null;
    for (const match of known) {
      if (match.feedIds.some((feedId) => feedIds.includes(feedId))) {
        continue;
      }
      const closeness = cosine(vector, match.vector);
      if (
        closeness >= storyThreshold &&
        closeness > (closest?.closeness ?? 0)
      ) {
        closest = { match, closeness };
      }
    }
    let storyId: string | null = null;
    if (closest != null) {
      storyId = closest.match.storyId ?? uuidv7();
      if (closest.match.storyId == null) {
        closest.match.storyId = storyId;
        await db.article.update({
          where: { id: closest.match.id },
          data: { storyId },
        });
      }
      await db.article.update({ where: { id: article.id }, data: { storyId } });
      groupedCount += 1;
    }
    await db.articleVector.upsert({
      where: { articleId: article.id },
      create: { articleId: article.id, vector: encoded },
      update: { vector: encoded },
    });
    known.push({ id: article.id, storyId, feedIds, vector });
  }
  return { ok: true, groupedCount };
}
