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
