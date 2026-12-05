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
  | { kind: "recommended" };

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
  // Read first: what is found depends on it.
  const settings = await readSettings(db);
  const found = await find();
  const articles = found.slice(0, pageSize).map((article) => {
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
      feed: shownFeed(article.entries[0]?.feed),
      favorite: article.favorite != null,
      readLater: article.readLater != null,
      read: article.read != null,
    };
  });
  return {
    articles,
    nextCursor: found.length > pageSize ? (articles.at(-1)?.id ?? null) : null,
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
      take: pageSize + 1,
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

// The articles whose title or excerpt has every word of the query, newest
// first. Without words, the latest articles. What articles say in full is not
// searched: it is kept apart from the database.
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
  const found = await db.article.findMany({
    where: {
      AND: [
        ...words.map((word) => ({
          OR: [{ title: { contains: word } }, { excerpt: { contains: word } }],
        })),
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
