-- AlterTable
ALTER TABLE "feeds" ADD COLUMN "fetch_failure" TEXT;
ALTER TABLE "feeds" ADD COLUMN "fetched_at" DATETIME;
ALTER TABLE "feeds" ADD COLUMN "name" TEXT;
ALTER TABLE "feeds" ADD COLUMN "paused_at" DATETIME;
