import type { Database } from "@/prisma/client";

// The latest digests, the newest first.
export async function listDigests(db: Database, input: { limit: number }) {
  return db.digest.findMany({
    select: { id: true, day: true, text: true, createdAt: true },
    orderBy: { day: "desc" },
    take: input.limit,
  });
}
