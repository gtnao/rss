-- CreateTable
CREATE TABLE "folders" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "position" INTEGER NOT NULL DEFAULT 0,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" DATETIME NOT NULL
);

-- AlterTable
-- Written by hand. Prisma rebuilds the table to add a column with a foreign
-- key, and D1 keeps foreign keys on, so dropping the old table would delete
-- every feed entry by cascade. SQLite can add such a column in place when it
-- defaults to NULL.
ALTER TABLE "feeds" ADD COLUMN "folder_id" TEXT REFERENCES "folders" ("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "feeds" ADD COLUMN "position" INTEGER NOT NULL DEFAULT 0;

-- CreateIndex
CREATE INDEX "feeds_folder_id_idx" ON "feeds"("folder_id");
