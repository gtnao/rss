import { articleExcerptLength, articleTitle } from "@/domain/article";
import type { AutomationKind } from "@/domain/settings";
import type { ArticleContentStore } from "@/ports/article-content-store";
import type { ArticleFetchQueue } from "@/ports/article-fetch-queue";
import type { ArticleSource } from "@/ports/article-source";
import { getPrisma } from "@/prisma/client";
import { indexArticleText } from "@/usecases/_helpers/article-text";
import type { UsecaseResult } from "@/usecases/_helpers/result";

type Args = {
  deps: {
    articleSource: ArticleSource;
    articleContentStore: ArticleContentStore;
    articleFetchQueue: ArticleFetchQueue;
  };
  input: { articleId: string };
};

type Result = UsecaseResult<
  { kind: "notFound" } | { kind: "unreachable" } | { kind: "unreadable" }
>;

// Reads the article's own page and keeps what there is to read in it. Running
// it again writes the same content over itself.
export async function fetchArticle({ deps, input }: Args): Promise<Result> {
  const db = getPrisma();
  const article = await db.article.findUnique({
    where: { id: input.articleId },
    select: {
      id: true,
      url: true,
      // The feeds that told what the article is called: not the pages
      // followed in place of a feed, which only link to it.
      _count: {
        select: { entries: { where: { feed: { linkPattern: null } } } },
      },
      // What its feeds ask to have done to it as it arrives.
      entries: {
        select: {
          feed: { select: { autoTranslate: true, autoSummarize: true } },
        },
      },
      translation: { select: { id: true } },
      summary: { select: { id: true } },
    },
  });
  if (article == null) {
    return { ok: false, failure: { kind: "notFound" } };
  }
  const fetched = await deps.articleSource.fetch({ url: article.url });
  if (!fetched.ok) {
    return { ok: false, failure: { kind: fetched.reason } };
  }
  await deps.articleContentStore.put({
    articleId: article.id,
    markdown: fetched.markdown,
  });
  if (fetched.embed == null) {
    await db.articleEmbed.deleteMany({ where: { articleId: article.id } });
  } else {
    await db.articleEmbed.upsert({
      where: { articleId: article.id },
      create: { articleId: article.id, ...fetched.embed },
      update: fetched.embed,
    });
  }
  // What a feed said of the article stands. An article no feed describes,
  // one the reader clipped or one a page only links to, is described by its
  // own page.
  const described =
    article._count.entries > 0
      ? {}
      : {
          ...(fetched.title == null
            ? {}
            : { title: articleTitle(fetched.title) }),
          excerpt: fetched.excerpt?.slice(0, articleExcerptLength.max) ?? null,
          // Without a date of its own it keeps when it was found.
          ...(fetched.publishedAt == null
            ? {}
            : { publishedAt: fetched.publishedAt }),
        };
  // After the content: an article with a picture has its content.
  await db.article.update({
    where: { id: article.id },
    data: { imageUrl: fetched.imageUrl, ...described },
  });
  await indexArticleText(db, deps.articleContentStore, article.id);
  // Last, now that there is content to work on. Each is a job of its own,
  // which decides for itself whether it is still wanted and allowed.
  const feeds = article.entries.map((entry) => entry.feed);
  const tasks: AutomationKind[] = [
    ...(article.translation == null && feeds.some((feed) => feed.autoTranslate)
      ? (["translate"] as const)
      : []),
    ...(article.summary == null && feeds.some((feed) => feed.autoSummarize)
      ? (["summarize"] as const)
      : []),
  ];
  if (tasks.length > 0) {
    await deps.articleFetchQueue.enqueue({
      jobs: tasks.map((task) => ({ articleId: article.id, task })),
    });
  }
  return { ok: true };
}
