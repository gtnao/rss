import { v7 as uuidv7 } from "uuid";
import { articleTitleFromUrl, normalizeArticleUrl } from "@/domain/article";
import type { ArticleFetchQueue } from "@/ports/article-fetch-queue";
import { getPrisma } from "@/prisma/client";
import type { UsecaseResult } from "@/usecases/_helpers/result";

type Args = {
  deps: { articleFetchQueue: ArticleFetchQueue };
  input: { url: string };
};

type Result = UsecaseResult<{ kind: "invalidUrl" }, { articleId: string }>;

// Keeps the page at the address as an article the reader clipped. A page a
// feed already brought is the same article, now clipped too. Running it again
// leaves the article as it is.
export async function clipArticle({ deps, input }: Args): Promise<Result> {
  const url = normalizeArticleUrl(input.url);
  if (url == null) {
    return { ok: false, failure: { kind: "invalidUrl" } };
  }
  const db = getPrisma();
  const known = await db.article.findUnique({
    where: { url },
    select: { id: true },
  });
  const articleId = known?.id ?? uuidv7();
  if (known == null) {
    // The job goes first, as when a feed brings an article: the other order
    // could leave an article whose content nothing would ever fetch.
    await deps.articleFetchQueue.enqueue({ jobs: [{ articleId }] });
    await db.article.create({
      data: { id: articleId, url, title: articleTitleFromUrl(url) },
    });
  }
  await db.articleClip.upsert({
    where: { articleId },
    create: { articleId },
    update: {},
  });
  return { ok: true, articleId };
}
