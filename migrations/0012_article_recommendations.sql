CREATE TABLE "article_recommendations" (
    "article_id" TEXT NOT NULL PRIMARY KEY,
    "score" INTEGER NOT NULL,
    "reason" TEXT NOT NULL,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "article_recommendations_article_id_fkey" FOREIGN KEY ("article_id") REFERENCES "articles" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX "article_recommendations_score_idx" ON "article_recommendations"("score");
