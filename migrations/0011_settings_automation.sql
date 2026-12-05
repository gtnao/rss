ALTER TABLE "feeds" ADD COLUMN "auto_translate" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "feeds" ADD COLUMN "auto_summarize" BOOLEAN NOT NULL DEFAULT false;

CREATE TABLE "settings" (
    "key" TEXT NOT NULL PRIMARY KEY,
    "value" TEXT NOT NULL,
    "updated_at" DATETIME NOT NULL
);

CREATE TABLE "automation_usages" (
    "day" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "count" INTEGER NOT NULL DEFAULT 0,

    PRIMARY KEY ("day", "kind")
);
