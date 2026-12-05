import type { Database } from "@/prisma/client";

// The latest digests, the newest first.
export async function listDigests(db: Database, input: { limit: number }) {
  return db.digest.findMany({
    select: { id: true, day: true, text: true, createdAt: true },
    orderBy: { day: "desc" },
    take: input.limit,
  });
}

// The digest of a day, or the latest when no day is named. Null when there
// is none.
export async function findDigest(db: Database, input: { day: string | null }) {
  return db.digest.findFirst({
    where: input.day == null ? {} : { day: input.day },
    select: { day: true, text: true },
    orderBy: { day: "desc" },
  });
}
