import { feedHistoryDays, suggestedFeedInterval } from "@/domain/feed-schedule";
import type { Database } from "@/prisma/client";

export async function listFeeds(db: Database) {
  return db.feed.findMany({
    select: {
      id: true,
      title: true,
      name: true,
      iconUrl: true,
      pausedAt: true,
      folderId: true,
    },
    orderBy: [{ position: "asc" }, { id: "asc" }],
  });
}

// The feeds followed with what another reader needs to follow them, in the
// order the app lists them: by folder, then as put in order.
export async function listSubscriptions(db: Database) {
  const feeds = await db.feed.findMany({
    select: {
      title: true,
      name: true,
      url: true,
      siteUrl: true,
      linkPattern: true,
      folder: { select: { name: true, position: true } },
    },
    orderBy: [{ position: "asc" }, { id: "asc" }],
  });
  return feeds.sort(
    (one, other) => (one.folder?.position ?? 0) - (other.folder?.position ?? 0),
  );
}

// The feeds with where each is read from and the folder it is kept in.
export async function listFeedSources(db: Database) {
  return db.feed.findMany({
    select: {
      id: true,
      title: true,
      name: true,
      url: true,
      pausedAt: true,
      autoTranslate: true,
      autoSummarize: true,
      folder: { select: { id: true, name: true } },
    },
    orderBy: [{ position: "asc" }, { id: "asc" }],
  });
}

export async function findFeed(db: Database, input: { id: string }) {
  return db.feed.findUnique({
    where: { id: input.id },
    select: {
      id: true,
      autoTranslate: true,
      autoSummarize: true,
      title: true,
      url: true,
      name: true,
      folderId: true,
      linkPattern: true,
      fetchIntervalMinutes: true,
      siteUrl: true,
      pausedAt: true,
      fetchedAt: true,
      fetchFailure: true,
      iconUrl: true,
      createdAt: true,
      _count: { select: { entries: true } },
    },
  });
}

export async function listFolders(db: Database) {
  return db.folder.findMany({
    select: { id: true, name: true },
    orderBy: [{ position: "asc" }, { id: "asc" }],
  });
}

export async function findFolder(db: Database, input: { id: string }) {
  return db.folder.findUnique({
    where: { id: input.id },
    select: { id: true, name: true, _count: { select: { feeds: true } } },
  });
}

// Every feed with how it has fared of late: what it published in the last
// feedHistoryDays and how much of that the reader opened.
export async function listFeedHealth(db: Database, input: { now: Date }) {
  const since = new Date(
    input.now.getTime() - feedHistoryDays * 24 * 60 * 60 * 1_000,
  );
  const recent = { article: { publishedAt: { gte: since } } };
  const [feeds, published, opened, latest] = await Promise.all([
    db.feed.findMany({
      select: {
        id: true,
        title: true,
        name: true,
        url: true,
        iconUrl: true,
        pausedAt: true,
        fetchedAt: true,
        fetchFailure: true,
        fetchIntervalMinutes: true,
        autoTranslate: true,
        autoSummarize: true,
        folderId: true,
        createdAt: true,
        folder: { select: { name: true } },
      },
      orderBy: [{ position: "asc" }, { id: "asc" }],
    }),
    db.feedEntry.groupBy({ by: ["feedId"], where: recent, _count: true }),
    db.feedEntry.groupBy({
      by: ["feedId"],
      where: { article: { ...recent.article, views: { some: {} } } },
      _count: true,
    }),
    // The newest article of each feed.
    db.$queryRaw<{ feed_id: string; published_at: string | null }[]>`
      SELECT e.feed_id, MAX(a.published_at) AS published_at
      FROM feed_entries e JOIN articles a ON a.id = e.article_id
      GROUP BY e.feed_id`,
  ]);
  const count = (rows: { feedId: string; _count: number }[], id: string) =>
    rows.find((row) => row.feedId === id)?._count ?? 0;
  return feeds.map((feed) => {
    const last = latest.find((row) => row.feed_id === feed.id)?.published_at;
    const recentArticles = count(published, feed.id);
    return {
      ...feed,
      recentArticles,
      openedArticles: count(opened, feed.id),
      latestArticleAt: last == null ? null : new Date(last),
      suggestedIntervalMinutes: suggestedFeedInterval({
        followedDays:
          (input.now.getTime() - feed.createdAt.getTime()) /
          (24 * 60 * 60 * 1_000),
        recentArticles,
      }),
    };
  });
}

// How many of a feed's articles have no translation, and no summary, yet.
export async function countFeedBacklog(db: Database, input: { id: string }) {
  const of = { entries: { some: { feedId: input.id } } };
  const [untranslated, unsummarized] = await Promise.all([
    db.article.count({ where: { ...of, translation: null } }),
    db.article.count({ where: { ...of, summary: null } }),
  ]);
  return { untranslated, unsummarized };
}
