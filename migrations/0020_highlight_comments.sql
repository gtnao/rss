CREATE TABLE "highlight_comments" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "highlight_id" TEXT NOT NULL,
    "text" TEXT NOT NULL,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "highlight_comments_highlight_id_fkey" FOREIGN KEY ("highlight_id") REFERENCES "article_highlights" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX "highlight_comments_highlight_id_idx" ON "highlight_comments"("highlight_id");

-- What was noted of a highlight becomes its first comment, under an id in
-- the shape of the others.
INSERT INTO "highlight_comments" ("id", "highlight_id", "text", "created_at")
SELECT
  lower(
    substr(hex(randomblob(4)), 1, 8) || '-' || substr(hex(randomblob(2)), 1, 4) || '-7' ||
    substr(hex(randomblob(2)), 2, 3) || '-8' || substr(hex(randomblob(2)), 2, 3) || '-' ||
    hex(randomblob(6))
  ),
  "id", "note", "updated_at"
FROM "article_highlights" WHERE "note" <> '';

-- Dropped in place: the table is not made again, so nothing under it goes.
ALTER TABLE "article_highlights" DROP COLUMN "note";
