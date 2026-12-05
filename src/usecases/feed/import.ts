import {
  feedTitle,
  normalizeFeedLinkPattern,
  normalizeFeedUrl,
} from "@/domain/feed";
import { folderName } from "@/domain/folder";
import type { FeedFetchQueue } from "@/ports/feed-fetch-queue";
import { getPrisma } from "@/prisma/client";
import type { UsecaseResult } from "@/usecases/_helpers/result";

// As many feeds as one import takes.
const importLimit = 500;

type Args = {
  deps: { feedFetchQueue: FeedFetchQueue };
  input: {
    subscriptions: {
      title: string;
      url: string;
      siteUrl: string | null;
      folder: string | null;
      linkPattern: string | null;
    }[];
    autoTranslate: boolean;
    autoSummarize: boolean;
  };
};

type Result = UsecaseResult<
  never,
  { addedCount: number; skippedCount: number }
>;

// Follows the feeds of a list of subscriptions, in the folders it names,
// which are made where there are none by those names. A feed followed
// already, or with no address to fetch, is skipped. The feeds are not read
// here: each is fetched after, which also tells whether it is one.
export async function importFeeds({ deps, input }: Args): Promise<Result> {
  const db = getPrisma();
  const given = input.subscriptions.slice(0, importLimit).flatMap((each) => {
    const url = normalizeFeedUrl(each.url);
    return url == null ? [] : [{ ...each, url }];
  });
  const followed = new Set(
    (await db.feed.findMany({ select: { url: true } })).map((feed) => feed.url),
  );
  const folderIds = new Map(
    (await db.folder.findMany({ select: { id: true, name: true } })).map(
      (folder) => [folder.name, folder.id] as const,
    ),
  );
  let folderPosition =
    (await db.folder.aggregate({ _max: { position: true } }))._max.position ??
    0;
  let feedPosition =
    (await db.feed.aggregate({ _max: { position: true } }))._max.position ?? 0;
  const addedIds: string[] = [];
  for (const each of given) {
    if (followed.has(each.url)) {
      continue;
    }
    followed.add(each.url);
    const name = each.folder == null ? "" : folderName(each.folder);
    let folderId = name === "" ? null : (folderIds.get(name) ?? null);
    if (name !== "" && folderId == null) {
      folderPosition += 1;
      folderId = (
        await db.folder.create({
          data: { name, position: folderPosition },
          select: { id: true },
        })
      ).id;
      folderIds.set(name, folderId);
    }
    feedPosition += 1;
    const feed = await db.feed.create({
      data: {
        url: each.url,
        linkPattern:
          each.linkPattern == null
            ? null
            : normalizeFeedLinkPattern(each.linkPattern),
        // Named by its address until it is read, when it names itself.
        title: feedTitle(each.title) || each.url,
        siteUrl: each.siteUrl == null ? null : normalizeFeedUrl(each.siteUrl),
        folderId,
        autoTranslate: input.autoTranslate,
        autoSummarize: input.autoSummarize,
        position: feedPosition,
      },
      select: { id: true },
    });
    addedIds.push(feed.id);
  }
  await deps.feedFetchQueue.enqueue({
    jobs: addedIds.map((feedId) => ({ feedId })),
  });
  return {
    ok: true,
    addedCount: addedIds.length,
    skippedCount: input.subscriptions.length - addedIds.length,
  };
}
