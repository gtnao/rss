-- What each article says, to be searched: its title and text, with those of
-- its translation and its summary. Kept by the app, not by Prisma, which
-- knows no such table. Three letters at a time, so that languages written
-- without spaces are found too.
CREATE VIRTUAL TABLE "article_texts" USING fts5(
  article_id UNINDEXED,
  title,
  body,
  tokenize = 'trigram'
);
