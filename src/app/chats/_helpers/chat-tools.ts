import { z } from "zod";
import { getArticleContentStore } from "@/di/article-content-store";
import { getArticleFetchQueue } from "@/di/article-fetch-queue";
import { getFeedFetchQueue } from "@/di/feed-fetch-queue";
import { getFeedSource } from "@/di/feed-source";
import { getSiteIconSource } from "@/di/site-icon-source";
import { chatLookupLength } from "@/domain/chat";
import { feedLabel } from "@/domain/feed";
import type { ChatTool } from "@/ports/chat-responder";
import { getPrisma } from "@/prisma/client";
import { findArticle, searchArticles } from "@/queries/article";
import { listFeedSources } from "@/queries/feed";
import { readSettings } from "@/queries/setting";
import { clipArticle } from "@/usecases/article/clip";
import { markArticle } from "@/usecases/article/mark";
import { markArticlesRead } from "@/usecases/article/read";
import { registerFeed } from "@/usecases/feed/register";

const searchLimit = 12;
// How many of a page's lists of links, and of the links of each, the
// assistant is shown to choose from.
const shownLinkGroups = 4;
const shownLinks = 4;

// What the assistant can do in the app: look up the reader's articles and
// feeds as the app itself reads them, and act for the reader as the app's
// own pages do. Nothing here deletes anything.
export function chatTools(): ChatTool[] {
  const db = getPrisma();
  return [
    chatTool({
      name: "searchArticles",
      description:
        "Find the reader's articles whose title or excerpt has every word given, newest first. With no words, list the latest articles.",
      input: z.object({
        query: z.string().describe("Words separated by spaces. May be empty."),
      }),
      run: ({ query }) => searchArticles(db, { query, limit: searchLimit }),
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
        "List the feeds the reader follows, with their folders. Use it before recommending feeds, to leave out what is followed already, and to answer what the reader follows.",
      input: z.object({}),
      async run() {
        const feeds = await listFeedSources(db);
        return feeds.map((feed) => ({
          id: feed.id,
          title: feedLabel(feed),
          url: feed.url,
          folder: feed.folder?.name ?? null,
          paused: feed.pausedAt != null,
        }));
      },
    }),
    chatTool({
      name: "addFeed",
      description:
        "Follow a site for the reader. Give the address of the site, of a page of it, or of its feed: the feed is found from it. If the site has no feed, the result lists the page's groups of links instead (choosePage): call again with the same url and the linkPattern of the group that is its articles. Only when the reader asked for it or agreed to it.",
      input: z.object({
        url: z.string().describe("An http(s) address."),
        linkPattern: z
          .string()
          .nullable()
          .describe(
            "Null at first. The pattern of a group from a choosePage result, to follow a page without a feed.",
          ),
      }),
      async run({ url, linkPattern }) {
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
            autoTranslate: settings.newFeedAutoTranslate,
            autoSummarize: settings.newFeedAutoSummarize,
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
  ];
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
