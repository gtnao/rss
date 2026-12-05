import { z } from "zod";
import { getAiProviders } from "@/di/ai-providers";
import { getArticleContentStore } from "@/di/article-content-store";
import { getArticleFetchQueue } from "@/di/article-fetch-queue";
import { getFeedFetchQueue } from "@/di/feed-fetch-queue";
import { getFeedSource } from "@/di/feed-source";
import { getSiteIconSource } from "@/di/site-icon-source";
import { getSummarizer } from "@/di/summarizer";
import { chatLookupLength } from "@/domain/chat";
import { feedLabel } from "@/domain/feed";
import { feedIntervals } from "@/domain/feed-schedule";
import { mutedKeywordLimit, mutedTopicsLength } from "@/domain/mute";
import { settingInterestsLength, summaryLanguageOf } from "@/domain/settings";
import type { ChatTool } from "@/ports/chat-responder";
import { getPrisma } from "@/prisma/client";
import {
  countUnreadArticles,
  findArticle,
  searchArticles,
} from "@/queries/article";
import { findDigest } from "@/queries/digest";
import { listFeedHealth } from "@/queries/feed";
import { listHighlightedArticles } from "@/queries/highlight";
import { readSettings } from "@/queries/setting";
import { clipArticle } from "@/usecases/article/clip";
import { markArticle } from "@/usecases/article/mark";
import { markArticlesRead } from "@/usecases/article/read";
import { markAllArticlesRead } from "@/usecases/article/read-all";
import { summarizeArticle } from "@/usecases/article/summarize";
import { automateFeed } from "@/usecases/feed/automate";
import { catchUpFeed } from "@/usecases/feed/catch-up";
import { deleteFeed } from "@/usecases/feed/delete";
import { moveFeed } from "@/usecases/feed/move";
import { pauseFeed } from "@/usecases/feed/pause";
import { registerFeed } from "@/usecases/feed/register";
import { renameFeed } from "@/usecases/feed/rename";
import { scheduleFeed } from "@/usecases/feed/schedule";
import { createFolder } from "@/usecases/folder/create";
import { deleteFolder } from "@/usecases/folder/delete";
import { renameFolder } from "@/usecases/folder/rename";
import { updateSettings } from "@/usecases/setting/update";

const searchLimit = 12;
// As many articles with highlights as the assistant is shown at once.
const highlightedLimit = 30;
// How many of a page's lists of links, and of the links of each, the
// assistant is shown to choose from.
const shownLinkGroups = 4;
const shownLinks = 4;

// What the assistant can do in the app: look up the reader's articles and
// feeds as the app itself reads them, and act for the reader as the app's
// own pages do.
export function chatTools(): ChatTool[] {
  const db = getPrisma();
  return [
    chatTool({
      name: "searchArticles",
      description:
        "Find the reader's articles that say every word given, in their title or anywhere in their text (their translation and summary included), newest first. With no words, list the latest articles. Can be narrowed to a feed, a folder, the unread, a mark, or the last days: null narrows nothing.",
      input: z.object({
        query: z.string().describe("Words separated by spaces. May be empty."),
        feedId: z.string().nullable().describe("Only this feed's articles."),
        folderId: z
          .string()
          .nullable()
          .describe("Only the articles of this folder's feeds."),
        unreadOnly: z.boolean().nullable(),
        mark: z
          .enum(["favorite", "readLater"])
          .nullable()
          .describe("Only the articles carrying this mark."),
        days: z
          .number()
          .int()
          .min(1)
          .max(365)
          .nullable()
          .describe("Only what was published in the last so many days."),
      }),
      run: (input) => searchArticles(db, { ...input, limit: searchLimit }),
    }),
    chatTool({
      name: "getArticle",
      description: "Read one of the reader's articles in full.",
      input: z.object({ articleId: z.string().describe("The article's id.") }),
      async run({ articleId }) {
        const article = await findArticle(db, { id: articleId });
        if (article == null) {
          return { error: "No such article." };
        }
        const content = await getArticleContentStore().get({
          articleId: article.id,
        });
        return {
          title: article.title,
          url: article.url,
          content: content?.slice(0, chatLookupLength.max) ?? null,
        };
      },
    }),
    chatTool({
      name: "listFeeds",
      description:
        "List the feeds the reader follows and the folders they are kept in, with how each has fared: unread articles, what it published in the last 30 days and how much of that the reader opened, whether fetching it fails. Use it before recommending feeds, to leave out what is followed already, to answer what the reader follows, before rearranging anything, and to advise which feeds to pause, drop or fetch less often.",
      input: z.object({}),
      async run() {
        const [feeds, folders, unread] = await Promise.all([
          listFeedHealth(db, { now: new Date() }),
          db.folder.findMany({
            select: { id: true, name: true },
            orderBy: [{ position: "asc" }, { id: "asc" }],
          }),
          countUnreadArticles(db),
        ]);
        return {
          folders,
          feeds: feeds.map((feed) => ({
            id: feed.id,
            title: feedLabel(feed),
            url: feed.url,
            folderId: feed.folderId,
            folder: feed.folder?.name ?? null,
            paused: feed.pausedAt != null,
            autoTranslate: feed.autoTranslate,
            autoSummarize: feed.autoSummarize,
            unread: unread.byFeed[feed.id] ?? 0,
            fetchFailure: feed.fetchFailure,
            // Null follows the setting for all feeds.
            fetchIntervalMinutes: feed.fetchIntervalMinutes,
            // Of the last 30 days: what it published, and how much of that
            // the reader opened.
            publishedLast30Days: feed.recentArticles,
            openedLast30Days: feed.openedArticles,
            latestArticleAt: feed.latestArticleAt,
          })),
        };
      },
    }),
    chatTool({
      name: "listHighlights",
      description:
        "List the passages the reader highlighted in their articles, with the comments they wrote on each, the article marked latest first. Their own notes: use them when asked what they marked, thought or meant to come back to. Can be narrowed to one article.",
      input: z.object({
        articleId: z.string().nullable().describe("Only this article's."),
      }),
      async run({ articleId }) {
        const articles = await listHighlightedArticles(db);
        return {
          articles: articles
            .filter((article) => articleId == null || article.id === articleId)
            .slice(0, highlightedLimit)
            .map((article) => ({
              id: article.id,
              title: article.title,
              highlights: article.highlights.map((highlight) => ({
                passage: highlight.text,
                comments: highlight.comments.map((comment) => comment.text),
              })),
            })),
        };
      },
    }),
    chatTool({
      name: "getDigest",
      description:
        "Read the digest the app wrote of what the feeds brought on a day: the latest one when the day is null. Its links are to the reader's articles.",
      input: z.object({
        day: z
          .string()
          .regex(/^\d{4}-\d{2}-\d{2}$/)
          .nullable()
          .describe("The day, as YYYY-MM-DD."),
      }),
      async run({ day }) {
        return (
          (await findDigest(db, { day })) ?? {
            error: "No digest for that day.",
          }
        );
      },
    }),
    chatTool({
      name: "getPreferences",
      description:
        "Read what the app goes by to choose and hide articles: the interests the reader wrote, the interests the app made out from their reading, the words muted (articles with one in their title are not taken in) and the topics muted (described in words; articles about them are marked read).",
      input: z.object({}),
      async run() {
        const settings = await readSettings(db);
        return {
          interests: settings.interests,
          learnedInterests: settings.learnedInterests,
          mutedKeywords: settings.mutedKeywords,
          mutedTopics: settings.mutedTopics,
        };
      },
    }),
    chatTool({
      name: "updatePreferences",
      description:
        "Change what the app goes by to choose and hide articles. Give only what changes: null leaves a field as it is. To add to the reader's interests give addInterests, a short line each: their own text is kept and the lines are added to it. interests and mutedTopics replace the whole text: use interests only when the reader asked for their text to be rewritten, read it with getPreferences first, and never put into it what the app made out by itself. Only when the reader asked for it or agreed to it.",
      input: z.object({
        addInterests: z
          .array(z.string().min(1).max(200))
          .max(10)
          .nullable()
          .describe(
            "Lines to add to the reader's interests, one subject each.",
          ),
        interests: z
          .string()
          .max(settingInterestsLength.max)
          .nullable()
          .describe("The reader's interests in their words, in full."),
        mutedTopics: z
          .string()
          .max(mutedTopicsLength.max)
          .nullable()
          .describe("The topics not to show, described in words, in full."),
        muteKeywords: z
          .array(z.string().min(1).max(mutedKeywordLimit.length))
          .nullable()
          .describe("Words to mute."),
        unmuteKeywords: z
          .array(z.string())
          .nullable()
          .describe("Muted words to stop muting."),
      }),
      subject: async (input) =>
        [
          ...(input.addInterests ?? []).map((line) => `+${line}`),
          ...(input.muteKeywords ?? []).map((word) => `+${word}`),
          ...(input.unmuteKeywords ?? []).map((word) => `-${word}`),
          input.mutedTopics,
          input.interests,
        ]
          .filter((part) => part != null && part !== "")
          .join(" / ")
          .slice(0, 160) || null,
      async run(input) {
        const settings = await readSettings(db);
        const dropped = new Set(
          (input.unmuteKeywords ?? []).map((word) => word.toLowerCase()),
        );
        const mutedKeywords = [
          ...new Set([
            ...settings.mutedKeywords.filter(
              (word) => !dropped.has(word.toLowerCase()),
            ),
            ...(input.muteKeywords ?? []).map((word) => word.trim()),
          ]),
        ].filter((word) => word !== "");
        if (mutedKeywords.length > mutedKeywordLimit.count) {
          return { error: "Too many muted words." };
        }
        const added = (input.addInterests ?? [])
          .map((line) => line.trim())
          .filter((line) => line !== "");
        const interests =
          input.interests == null && added.length === 0
            ? null
            : [(input.interests ?? settings.interests).trim(), ...added]
                .filter((part) => part !== "")
                .join("\n");
        if (
          interests != null &&
          interests.length > settingInterestsLength.max
        ) {
          return { error: "The interests would be too long." };
        }
        const changed = {
          ...(interests == null ? {} : { interests }),
          ...(input.mutedTopics == null
            ? {}
            : { mutedTopics: input.mutedTopics.trim() }),
          ...(input.muteKeywords == null && input.unmuteKeywords == null
            ? {}
            : { mutedKeywords }),
        };
        await updateSettings({ input: { settings: changed } });
        return { updated: changed };
      },
    }),
    chatTool({
      name: "addFeed",
      description:
        "Follow a site for the reader. Give the address of the site, of a page of it, or of its feed: the feed is found from it. If the site has no feed, the result lists the page's groups of links instead (choosePage): call again with the same url and the linkPattern of the group that is its articles. autoTranslate and autoSummarize set whether its articles are translated, and summarized, as they arrive: null follows the reader's setting for new feeds. Only when the reader asked for it or agreed to it.",
      input: z.object({
        url: z.string().describe("An http(s) address."),
        linkPattern: z
          .string()
          .nullable()
          .describe(
            "Null at first. The pattern of a group from a choosePage result, to follow a page without a feed.",
          ),
        autoTranslate: z.boolean().nullable(),
        autoSummarize: z.boolean().nullable(),
      }),
      async run({ url, linkPattern, autoTranslate, autoSummarize }) {
        const settings = await readSettings(db);
        const result = await registerFeed({
          deps: {
            feedSource: getFeedSource(),
            siteIconSource: getSiteIconSource(),
            feedFetchQueue: getFeedFetchQueue(),
          },
          input: {
            url,
            linkPattern,
            autoTranslate: autoTranslate ?? settings.newFeedAutoTranslate,
            autoSummarize: autoSummarize ?? settings.newFeedAutoSummarize,
          },
        });
        if (result.ok) {
          const feed = await db.feed.findUnique({
            where: { id: result.feedId },
            select: { id: true, title: true, url: true },
          });
          return { added: feed };
        }
        if (result.failure.kind === "choosePage") {
          return {
            choosePage: result.failure.groups
              .slice(0, shownLinkGroups)
              .map((group) => ({
                linkPattern: group.pattern,
                linkCount: group.links.length,
                examples: group.links
                  .slice(0, shownLinks)
                  .map((link) => link.title),
              })),
          };
        }
        return { error: result.failure.kind };
      },
    }),
    chatTool({
      name: "clipArticle",
      description:
        "Keep a web page as an article in the reader's clips, to read here. Only when the reader asked for it or agreed to it.",
      input: z.object({ url: z.string().describe("The page's address.") }),
      async run({ url }) {
        const result = await clipArticle({
          deps: { articleFetchQueue: getArticleFetchQueue() },
          input: { url },
        });
        return result.ok
          ? { clipped: { articleId: result.articleId, url } }
          : { error: result.failure.kind };
      },
    }),
    chatTool({
      name: "markArticle",
      description:
        "Put a mark on one of the reader's articles or take it off: favorite, readLater (to read later) or read. Only when the reader asked for it or agreed to it.",
      input: z.object({
        articleId: z.string().describe("The article's id."),
        mark: z.enum(["favorite", "readLater", "read"]),
        on: z.boolean().describe("True to put it on, false to take it off."),
      }),
      subject: async ({ articleId }) =>
        (await findArticle(db, { id: articleId }))?.title ?? null,
      async run({ articleId, mark, on }) {
        const article = await findArticle(db, { id: articleId });
        if (article == null) {
          return { error: "No such article." };
        }
        if (mark === "read") {
          await markArticlesRead({
            input: { articleIds: [articleId], read: on },
          });
        } else {
          await markArticle({ input: { articleId, mark, marked: on } });
        }
        return { marked: { articleId, title: article.title, mark, on } };
      },
    }),
    chatTool({
      name: "markAllRead",
      description:
        "Mark every unread article read: of one feed, of one folder's feeds, or all of them when both ids are null. Only when the reader asked for it or agreed to it.",
      input: z.object({
        feedId: z.string().nullable(),
        folderId: z.string().nullable(),
      }),
      subject: ({ feedId, folderId }) => scopeName({ feedId, folderId }),
      async run({ feedId, folderId }) {
        const subject = await scopeName({ feedId, folderId });
        const { count } = await markAllArticlesRead({
          input: { feedId, folderId },
        });
        return { subject, markedRead: count };
      },
    }),
    chatTool({
      name: "summarizeArticle",
      description:
        "Have one of the reader's articles summarized, and keep the summary with the article where the reader sees it. Returns the summary kept already when there is one. To answer a question about an article, read it with getArticle instead.",
      input: z.object({ articleId: z.string().describe("The article's id.") }),
      subject: async ({ articleId }) =>
        (await findArticle(db, { id: articleId }))?.title ?? null,
      async run({ articleId }) {
        const article = await findArticle(db, { id: articleId });
        if (article == null) {
          return { error: "No such article." };
        }
        if (article.summary == null) {
          const settings = await readSettings(db);
          const result = await summarizeArticle({
            deps: {
              articleContentStore: getArticleContentStore(),
              summarizer: getSummarizer(),
              aiProviders: getAiProviders(),
            },
            input: {
              articleId,
              language: summaryLanguageOf(settings),
              automatic: false,
              settings,
            },
          });
          if (!result.ok) {
            return { error: result.failure.kind };
          }
        }
        const summary = await db.articleSummary.findUnique({
          where: { articleId },
          select: { text: true },
        });
        return { subject: article.title, summary: summary?.text ?? null };
      },
    }),
    chatTool({
      name: "updateFeed",
      description:
        "Change how one of the reader's feeds is kept: its name, whether it is paused (not fetched on schedule), and whether its new articles are translated or summarized as they arrive. Null leaves a thing as it is. translateExisting and summarizeExisting have the articles it already holds translated, or summarized, now, in the background: for when the reader wants what was gathered before done as well. Only when the reader asked for it or agreed to it.",
      input: z.object({
        feedId: z.string(),
        name: z
          .string()
          .nullable()
          .describe("The name to show. Empty gives back the feed's own title."),
        paused: z.boolean().nullable(),
        autoTranslate: z.boolean().nullable(),
        autoSummarize: z.boolean().nullable(),
        translateExisting: z.boolean().nullable(),
        summarizeExisting: z.boolean().nullable(),
        fetchIntervalMinutes: z
          .union([
            z.literal(0),
            ...feedIntervals.map((each) => z.literal(each)),
          ])
          .nullable()
          .describe(
            "How often it is fetched, in minutes. 0 follows the setting for all feeds.",
          ),
      }),
      subject: ({ feedId }) => feedName(feedId),
      async run({
        feedId,
        name,
        paused,
        autoTranslate,
        autoSummarize,
        translateExisting,
        summarizeExisting,
        fetchIntervalMinutes,
      }) {
        const subject = await feedName(feedId);
        if (subject == null) {
          return { error: "No such feed." };
        }
        if (name != null) {
          await renameFeed({ input: { feedId, name } });
        }
        if (paused != null) {
          await pauseFeed({ input: { feedId, paused } });
        }
        if (autoTranslate != null) {
          await automateFeed({
            input: { feedId, kind: "translate", on: autoTranslate },
          });
        }
        if (autoSummarize != null) {
          await automateFeed({
            input: { feedId, kind: "summarize", on: autoSummarize },
          });
        }
        if (fetchIntervalMinutes != null) {
          await scheduleFeed({
            input: {
              feedId,
              intervalMinutes:
                fetchIntervalMinutes === 0 ? null : fetchIntervalMinutes,
            },
          });
        }
        // How many articles were put on the queue for each.
        const queued: { translate?: number; summarize?: number } = {};
        for (const kind of ["translate", "summarize"] as const) {
          if (kind === "translate" ? translateExisting : summarizeExisting) {
            const caughtUp = await catchUpFeed({
              deps: { articleFetchQueue: getArticleFetchQueue() },
              input: { feedId, kind },
            });
            queued[kind] = caughtUp.ok ? caughtUp.count : 0;
          }
        }
        return { subject, updated: true, queued };
      },
    }),
    chatTool({
      name: "moveFeed",
      description:
        "Put one of the reader's feeds in a folder, or take it out of its folder with a null folderId. Make the folder first with createFolder when there is none. Only when the reader asked for it or agreed to it.",
      input: z.object({ feedId: z.string(), folderId: z.string().nullable() }),
      subject: async ({ feedId, folderId }) => {
        const [feed, folder] = await Promise.all([
          feedName(feedId),
          folderId == null ? null : folderName(folderId),
        ]);
        return feed == null ? null : `${feed} → ${folder ?? "—"}`;
      },
      async run({ feedId, folderId }) {
        const result = await moveFeed({ input: { feedId, folderId } });
        return result.ok
          ? { subject: await feedName(feedId), moved: true }
          : { error: "No such feed or folder." };
      },
    }),
    chatTool({
      name: "removeFeed",
      description:
        "Stop following one of the reader's feeds and delete it, with the articles only it listed. Articles the reader marked or clipped stay. This cannot be undone: to keep its articles, pause it with updateFeed instead. Only when the reader asked for exactly this.",
      input: z.object({ feedId: z.string() }),
      subject: ({ feedId }) => feedName(feedId),
      async run({ feedId }) {
        const subject = await feedName(feedId);
        const result = await deleteFeed({
          deps: { articleContentStore: getArticleContentStore() },
          input: { feedId },
        });
        return result.ok
          ? { subject, deletedArticles: result.deletedArticleCount }
          : { error: "No such feed." };
      },
    }),
    chatTool({
      name: "createFolder",
      description:
        "Make a folder to keep feeds in. Returns its id, to move feeds into it. Only when the reader asked for it or agreed to it.",
      input: z.object({ name: z.string() }),
      subject: async ({ name }) => name,
      async run({ name }) {
        const result = await createFolder({ input: { name, feedId: null } });
        return result.ok
          ? { subject: name, folderId: result.folderId }
          : { error: result.failure.kind };
      },
    }),
    chatTool({
      name: "renameFolder",
      description:
        "Give one of the reader's folders another name. Only when the reader asked for it or agreed to it.",
      input: z.object({ folderId: z.string(), name: z.string() }),
      subject: async ({ folderId, name }) => {
        const folder = await folderName(folderId);
        return folder == null ? null : `${folder} → ${name}`;
      },
      async run({ folderId, name }) {
        const result = await renameFolder({ input: { folderId, name } });
        return result.ok
          ? { subject: name, renamed: true }
          : { error: result.failure.kind };
      },
    }),
    chatTool({
      name: "deleteFolder",
      description:
        "Delete one of the reader's folders. Its feeds and their articles stay, in no folder. Only when the reader asked for it or agreed to it.",
      input: z.object({ folderId: z.string() }),
      subject: ({ folderId }) => folderName(folderId),
      async run({ folderId }) {
        const subject = await folderName(folderId);
        if (subject == null) {
          return { error: "No such folder." };
        }
        await deleteFolder({ input: { folderId } });
        return { subject, deleted: true };
      },
    }),
  ];

  async function feedName(feedId: string): Promise<string | null> {
    const feed = await db.feed.findUnique({
      where: { id: feedId },
      select: { title: true, name: true },
    });
    return feed == null ? null : feedLabel(feed);
  }

  async function folderName(folderId: string): Promise<string | null> {
    const folder = await db.folder.findUnique({
      where: { id: folderId },
      select: { name: true },
    });
    return folder?.name ?? null;
  }

  // The name of what a marking of all covers. Null for all there is.
  async function scopeName(scope: {
    feedId: string | null;
    folderId: string | null;
  }): Promise<string | null> {
    return scope.feedId != null
      ? feedName(scope.feedId)
      : scope.folderId != null
        ? folderName(scope.folderId)
        : null;
  }
}

// A tool whose input is checked against its schema before it runs: what the
// model gives is told its mistake instead of being run with it.
function chatTool<Schema extends z.ZodType>(tool: {
  name: string;
  description: string;
  input: Schema;
  run(input: z.infer<Schema>): Promise<unknown>;
  subject?(input: z.infer<Schema>): Promise<string | null>;
}): ChatTool {
  const { $schema: _, ...parameters } = z.toJSONSchema(tool.input) as Record<
    string,
    unknown
  >;
  return {
    name: tool.name,
    description: tool.description,
    parameters,
    async run(input) {
      const parsed = tool.input.safeParse(input);
      return parsed.success
        ? tool.run(parsed.data)
        : { error: `Invalid input: ${parsed.error.message.slice(0, 300)}` };
    },
    async subject(input) {
      const parsed = tool.input.safeParse(input);
      return parsed.success
        ? ((await tool.subject?.(parsed.data)) ?? null)
        : null;
    },
  };
}
