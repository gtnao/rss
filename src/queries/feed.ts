import type { Database } from "@/prisma/client";

export async function listFeeds(db: Database) {
  return db.feed.findMany({
    select: { id: true, title: true },
    orderBy: { id: "asc" },
  });
}

export async function findFeed(db: Database, input: { id: string }) {
  return db.feed.findUnique({
    where: { id: input.id },
    select: { id: true, title: true, url: true, createdAt: true },
  });
}
