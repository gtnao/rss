import { feedLabel } from "@/domain/feed";
import { summaryLead } from "@/domain/summary";
import type { Database } from "@/prisma/client";
import { readSettings } from "./setting";

const pageSize = 30;

// The feed an article is shown as coming from: the first that listed it.
const feedSelect = {
  id: true,
  title: true,
  name: true,
  iconUrl: true,
} as const;

type SelectedFeed = {
  id: string;
  title: string;
  name: string | null;
  iconUrl: string | null;
};

function shownFeed(feed: SelectedFeed | undefined) {
  return feed == null
    ? null
    : { id: feed.id, title: feedLabel(feed), iconUrl: feed.iconUrl };
}

export type ArticleFilter =
  | { kind: "all" }
  | { kind: "feed"; feedId: string }
  // Those of any feed in the folder.
  | { kind: "folder"; folderId: string }
  | { kind: "favorite" }
  | { kind: "readLater" }
  // Those the reader clipped, the latest clipped first.
  | { kind: "clip" }
  // The unread ones that suit the reader's interests, the best suited
  // first.
  | { kind: "recommended" }
  // Those found by a search, all on one page.
  | { kind: "found"; articleIds: string[] };

// A page of articles, newest first. The cursor is the id of the last article
// of the page before; null asks for the first page.
export async function listArticles(
  db: Database,
  input: {
    filter: ArticleFilter;
    // Leaves out the articles already read.
    unreadOnly?: boolean;
    cursor: string | null;
  },
) {
  const { filter } = input;
  const size = filter.kind === "found" ? filter.articleIds.length : pageSize;
  // Read first: what is found depends on it.
  const settings = await readSettings(db);
  const found = await find();
  // How many articles tell each story the found ones tell.
  const storyIds = [
    ...new Set(found.flatMap((article) => article.storyId ?? [])),
  ];
  const stories =
    storyIds.length === 0
      ? []
      : await db.article.groupBy({
          by: ["storyId"],
          where: { storyId: { in: storyIds } },
          _count: { _all: true },
        });
  const articles = found.slice(0, size).map((article) => {
    const lead =
      settings.listSummaries && article.summary != null
        ? summaryLead(article.summary.text)
        : null;
    return {
      id: article.id,
      url: article.url,
      title:
        (settings.listTranslatedTitles ? article.translation?.title : null) ??
        article.title,
      excerpt: lead ?? article.excerpt,
      // The excerpt is how the article's summary opens, not its own words.
      summarized: lead != null,
      // Why the article suits the reader, where it was found to.
      recommendation:
        article.recommendation != null &&
        article.recommendation.score >= settings.recommendationMinScore &&
        article.recommendation.reason !== ""
          ? article.recommendation.reason
          : null,
      imageUrl: article.imageUrl,
      publishedAt: article.publishedAt,
      // How many other articles tell the same story.
      sameStoryCount:
        article.storyId == null
          ? 0
          : (stories.find((story) => story.storyId === article.storyId)?._count
              ._all ?? 1) - 1,
      // How many passages the reader marked, and how many comments they
      // wrote on them.
      highlightCount: article.highlights.length,
      commentCount: article.highlights.reduce(
        (sum, highlight) => sum + highlight._count.comments,
        0,
      ),
      feed: shownFeed(article.entries[0]?.feed),
      favorite: article.favorite != null,
      readLater: article.readLater != null,
      read: article.read != null,
    };
  });
  return {
    articles,
    nextCursor: found.length > size ? (articles.at(-1)?.id ?? null) : null,
  };

  function find() {
    return db.article.findMany({
      where: {
        ...(filter.kind === "feed"
          ? { entries: { some: { feedId: filter.feedId } } }
          : filter.kind === "folder"
            ? { entries: { some: { feed: { folderId: filter.folderId } } } }
            : filter.kind === "favorite"
              ? { favorite: { isNot: null } }
              : filter.kind === "readLater"
                ? { readLater: { isNot: null } }
                : filter.kind === "clip"
                  ? { clip: { isNot: null } }
                  : filter.kind === "recommended"
                    ? {
                        recommendation: {
                          score: { gte: settings.recommendationMinScore },
                        },
                        read: { is: null },
                      }
                    : filter.kind === "found"
                      ? { id: { in: filter.articleIds } }
                      : {}),
        ...(input.unreadOnly === true ? { read: { is: null } } : {}),
      },
      select: {
        id: true,
        url: true,
        title: true,
        excerpt: true,
        imageUrl: true,
        publishedAt: true,
        storyId: true,
        highlights: { select: { _count: { select: { comments: true } } } },
        entries: { select: { feed: { select: feedSelect } }, take: 1 },
        favorite: { select: { id: true } },
        readLater: { select: { id: true } },
        read: { select: { id: true } },
        translation: { select: { title: true } },
        summary: { select: { text: true } },
        recommendation: { select: { score: true, reason: true } },
      },
      orderBy:
        filter.kind === "clip"
          ? [{ clip: { createdAt: "desc" } }, { id: "desc" }]
          : filter.kind === "recommended"
            ? [
                { recommendation: { score: "desc" } },
                { publishedAt: { sort: "desc", nulls: "last" } },
                { id: "desc" },
              ]
            : [
                { publishedAt: { sort: "desc", nulls: "last" } },
                { id: "desc" },
              ],
      ...(input.cursor == null
        ? {}
        : { cursor: { id: input.cursor }, skip: 1 }),
      // One more than is shown, to learn whether there is a page after.
      take: size + 1,
    });
  }
}

export type ArticlePage = Awaited<ReturnType<typeof listArticles>>;

export async function findArticle(db: Database, input: { id: string }) {
  return db.article.findUnique({
    where: { id: input.id },
    select: {
      id: true,
      url: true,
      title: true,
      imageUrl: true,
      publishedAt: true,
      storyId: true,
      highlights: { select: { _count: { select: { comments: true } } } },
      createdAt: true,
      entries: { select: { feed: { select: feedSelect } }, take: 1 },
      favorite: { select: { id: true } },
      readLater: { select: { id: true } },
      read: { select: { id: true } },
      clip: { select: { id: true } },
      embed: { select: { url: true, aspectRatio: true } },
      translation: { select: { title: true } },
      summary: { select: { text: true } },
    },
  });
}

// How many articles are unread: in all, of those clipped, and by the feeds
// that list them. An
// article two feeds list counts for each, and once in all.
export async function countUnreadArticles(db: Database) {
  const unread = { read: { is: null } };
  const settings = await readSettings(db);
  const [total, clipped, recommended, byFeed] = await Promise.all([
    db.article.count({ where: unread }),
    db.article.count({ where: { ...unread, clip: { isNot: null } } }),
    db.article.count({
      where: {
        ...unread,
        recommendation: { score: { gte: settings.recommendationMinScore } },
      },
    }),
    db.feedEntry.groupBy({
      by: ["feedId"],
      where: { article: unread },
      _count: { _all: true },
    }),
  ]);
  return {
    total,
    clipped,
    recommended,
    byFeed: Object.fromEntries(
      byFeed.map((group) => [group.feedId, group._count._all]),
    ),
  };
}

// As many articles as a search by text finds: D1 takes a hundred values in
// one query, and these are asked for by id after.
export const foundArticleLimit = 60;

// The ids of the articles that say every word given, in their title or
// their text (their translation and summary included), newest first. A word
// of three letters or more is looked up in the index; a shorter one, which
// the index cannot tell, is looked for through all that is kept.
export async function findArticleIdsByText(
  db: Database,
  input: { words: string[]; limit: number },
): Promise<string[]> {
  const long = input.words.filter((word) => [...word].length >= 3);
  const short = input.words.filter((word) => [...word].length < 3);
  const conditions = [
    ...(long.length === 0 ? [] : ["article_texts MATCH ?"]),
    ...short.map(
      () =>
        "(article_texts.title LIKE ? ESCAPE '\\' OR article_texts.body LIKE ? ESCAPE '\\')",
    ),
  ];
  if (conditions.length === 0) {
    return [];
  }
  const rows = await db.$queryRawUnsafe<{ id: string }[]>(
    `SELECT a.id AS id FROM article_texts JOIN articles a ON a.id = article_texts.article_id
     WHERE ${conditions.join(" AND ")}
     ORDER BY a.published_at DESC, a.id DESC LIMIT ?`,
    ...(long.length === 0
      ? []
      : [long.map((word) => `"${word.replaceAll('"', '""')}"`).join(" ")]),
    ...short.flatMap((word) => {
      const pattern = `%${word.replace(/[\\%_]/g, "\\$&")}%`;
      return [pattern, pattern];
    }),
    input.limit,
  );
  return rows.map((row) => row.id);
}

// The articles that say every word of the query, in their title, excerpt or
// text, newest first. Without words, the latest articles.
export async function searchArticles(
  db: Database,
  input: {
    query: string;
    limit: number;
    // Narrows what is searched. Each left out, or null, narrows nothing.
    feedId?: string | null;
    folderId?: string | null;
    unreadOnly?: boolean | null;
    mark?: "favorite" | "readLater" | null;
    // Only what was published in the last so many days.
    days?: number | null;
  },
) {
  const words = input.query.split(/\s+/).filter((word) => word !== "");
  const byText =
    words.length === 0
      ? []
      : await findArticleIdsByText(db, { words, limit: foundArticleLimit });
  const found = await db.article.findMany({
    where: {
      AND: [
        // By their text, or else by their title and excerpt: an article is
        // searched by those before its text is kept.
        ...(words.length === 0
          ? []
          : [
              {
                OR: [
                  { id: { in: byText } },
                  {
                    AND: words.map((word) => ({
                      OR: [
                        { title: { contains: word } },
                        { excerpt: { contains: word } },
                      ],
                    })),
                  },
                ],
              },
            ]),
        ...(input.feedId == null
          ? []
          : [{ entries: { some: { feedId: input.feedId } } }]),
        ...(input.folderId == null
          ? []
          : [{ entries: { some: { feed: { folderId: input.folderId } } } }]),
        ...(input.unreadOnly === true ? [{ read: { is: null } }] : []),
        ...(input.mark == null ? [] : [{ [input.mark]: { isNot: null } }]),
        ...(input.days == null
          ? []
          : [
              {
                publishedAt: {
                  gte: new Date(Date.now() - input.days * 24 * 60 * 60 * 1_000),
                },
              },
            ]),
      ],
    },
    select: {
      id: true,
      url: true,
      title: true,
      excerpt: true,
      publishedAt: true,
      read: { select: { id: true } },
      entries: { select: { feed: { select: feedSelect } }, take: 1 },
    },
    orderBy: [{ publishedAt: { sort: "desc", nulls: "last" } }, { id: "desc" }],
    take: input.limit,
  });
  return found.map((article) => ({
    id: article.id,
    url: article.url,
    title: article.title,
    excerpt: article.excerpt,
    publishedAt: article.publishedAt,
    read: article.read != null,
    feedTitle: shownFeed(article.entries[0]?.feed)?.title ?? null,
  }));
}

// The other articles that tell the story, newest first.
export async function listStoryArticles(
  db: Database,
  input: { storyId: string; exceptArticleId: string },
) {
  const found = await db.article.findMany({
    where: { storyId: input.storyId, id: { not: input.exceptArticleId } },
    select: {
      id: true,
      title: true,
      translation: { select: { title: true } },
      entries: { select: { feed: { select: feedSelect } }, take: 1 },
    },
    orderBy: [{ publishedAt: { sort: "desc", nulls: "last" } }, { id: "desc" }],
    take: 8,
  });
  return found.map((article) => ({
    id: article.id,
    title: article.translation?.title ?? article.title,
    feedTitle: shownFeed(article.entries[0]?.feed)?.title ?? null,
  }));
}
