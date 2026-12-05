ALTER TABLE "articles" ADD COLUMN "story_id" TEXT;

CREATE INDEX "articles_story_id_idx" ON "articles"("story_id");

CREATE TABLE "article_vectors" (
    "article_id" TEXT NOT NULL PRIMARY KEY,
    "vector" TEXT NOT NULL,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "article_vectors_article_id_fkey" FOREIGN KEY ("article_id") REFERENCES "articles" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX "article_vectors_created_at_idx" ON "article_vectors"("created_at");
