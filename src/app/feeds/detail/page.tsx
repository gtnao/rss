import { Anchor, Badge, EmptyState, Group, Loader } from "@mantine/core";
import { IconChecks, IconExternalLink, IconInbox } from "@tabler/icons-react";
import { useEffect, useState } from "react";
import {
  data,
  redirect,
  type ShouldRevalidateFunctionArgs,
  useFetcher,
} from "react-router";
import { useFormatter, useTranslations } from "use-intl";
import {
  ArticleList,
  ArticleListControls,
} from "@/app/_components/article-list";
import { FeedAvatar } from "@/app/_components/feed-avatar";
import { actionFailure } from "@/app/_helpers/action-result";
import { pageTitle } from "@/app/_helpers/page-title";
import { readPreferences } from "@/app/_helpers/preferences";
import { cursorOf, routes } from "@/app/_helpers/routes";
import { useRefreshWhile } from "@/app/_helpers/use-refresh-while";
import { PageContainer } from "@/components/page-container";
import { PageHeader } from "@/components/page-header";
import { getAiProviders } from "@/di/ai-providers";
import { getArticleContentStore } from "@/di/article-content-store";
import { getArticleFetchQueue } from "@/di/article-fetch-queue";
import { getFeedFetchQueue } from "@/di/feed-fetch-queue";
import { hasTranslationService } from "@/di/translator";
import { feedLabel } from "@/domain/feed";
import { getTranslations } from "@/i18n/translate";
import { getPrisma } from "@/prisma/client";
import { listArticles } from "@/queries/article";
import { countFeedBacklog, findFeed, listFolders } from "@/queries/feed";
import { automateFeed } from "@/usecases/feed/automate";
import { catchUpFeed } from "@/usecases/feed/catch-up";
import { deleteFeed } from "@/usecases/feed/delete";
import { moveFeed } from "@/usecases/feed/move";
import { pauseFeed } from "@/usecases/feed/pause";
import { refreshFeed } from "@/usecases/feed/refresh";
import { renameFeed } from "@/usecases/feed/rename";
import { scheduleFeed } from "@/usecases/feed/schedule";
import { FeedMenu } from "./_components/feed-menu";
import { actionSchema } from "./_helpers/action-schema";
import type { Route } from "./+types/page";

// How long after a feed is added its first fetch is still expected.
const firstFetchWindowMs = 60_000;
// How long after a feed is added its articles' own pages are still being
// read. Kept short: every look at the page in that time is a load.
const articlePagesWindowMs = 120_000;

export function meta({ loaderData }: Route.MetaArgs) {
  return loaderData == null
    ? []
    : [{ title: pageTitle(loaderData.feed.label) }];
}

export async function loader({ params, request }: Route.LoaderArgs) {
  const db = getPrisma();
  const feed = await findFeed(db, { id: params.feedId });
  if (feed == null) {
    throw data(null, { status: 404 });
  }
  const preferences = await readPreferences(request);
  const page = await listArticles(db, {
    filter: { kind: "feed", feedId: feed.id },
    unreadOnly: preferences.unreadOnly,
    cursor: cursorOf(request),
  });
  return {
    feed: {
      id: feed.id,
      label: feedLabel(feed),
      title: feed.title,
      name: feed.name,
      folderId: feed.folderId,
      paused: feed.pausedAt != null,
      autoTranslate: feed.autoTranslate,
      autoSummarize: feed.autoSummarize,
      fetchedAt: feed.fetchedAt,
      fetchFailure: feed.fetchFailure,
      siteUrl: feed.siteUrl,
      url: feed.url,
      linkPattern: feed.linkPattern,
      fetchIntervalMinutes: feed.fetchIntervalMinutes,
      createdAt: feed.createdAt,
      iconUrl: feed.iconUrl,
      articleCount: feed._count.entries,
    },
    page,
    preferences,
    folders: await listFolders(db),
    // The articles the feed holds that could still be translated, and
    // summarized, at the reader's asking: none where nothing could do it.
    backlog: await backlogOf(db, feed.id),
    // What times are told relative to, the same on the server and in the
    // browser.
    now: new Date(),
    awaitingFirstFetch:
      feed._count.entries === 0 &&
      Date.now() - feed.createdAt.getTime() < firstFetchWindowMs,
    // An article has its picture only once its own page is read. One whose
    // page offers none keeps the page loading until the time is up.
    awaitingArticlePages:
      Date.now() - feed.createdAt.getTime() < articlePagesWindowMs &&
      page.articles.some((article) => article.imageUrl == null),
  };
}

export async function action({ params, request }: Route.ActionArgs) {
  const parsed = actionSchema.safeParse(
    Object.fromEntries(await request.formData()),
  );
  if (!parsed.success) {
    return actionFailure(getTranslations()("validation.invalid"));
  }
  const feedId = params.feedId;
  const input = parsed.data;
  if (input.intent === "catchUp") {
    const caughtUp = await catchUpFeed({
      deps: { articleFetchQueue: getArticleFetchQueue() },
      input: { feedId, kind: input.kind },
    });
    if (!caughtUp.ok) {
      throw data(null, { status: 404 });
    }
    return { ok: true as const, caughtUp: caughtUp.count };
  }
  const result =
    input.intent === "refresh"
      ? await refreshFeed({
          deps: { feedFetchQueue: getFeedFetchQueue() },
          input: { feedId, older: input.older === "true" },
        })
      : input.intent === "rename"
        ? await renameFeed({ input: { feedId, name: input.name } })
        : input.intent === "pause"
          ? await pauseFeed({ input: { feedId, paused: input.paused } })
          : input.intent === "move"
            ? await moveFeed({
                input: { feedId, folderId: input.folderId || null },
              })
            : input.intent === "automate"
              ? await automateFeed({
                  input: { feedId, kind: input.kind, on: input.on },
                })
              : input.intent === "schedule"
                ? await scheduleFeed({
                    input: { feedId, intervalMinutes: input.intervalMinutes },
                  })
                : await deleteFeed({
                    deps: { articleContentStore: getArticleContentStore() },
                    input: { feedId },
                  });
  if (!result.ok) {
    throw data(null, { status: 404 });
  }
  return input.intent === "delete"
    ? redirect(routes.articles.list)
    : { ok: true as const };
}

async function backlogOf(db: ReturnType<typeof getPrisma>, feedId: string) {
  const ai = getAiProviders().length > 0;
  const translation = ai || hasTranslationService();
  if (!ai && !translation) {
    return { untranslated: 0, unsummarized: 0 };
  }
  const counted = await countFeedBacklog(db, { id: feedId });
  return {
    untranslated: translation ? counted.untranslated : 0,
    unsummarized: ai ? counted.unsummarized : 0,
  };
}

// A list is not loaded again for the articles scrolled past in it: they are
// shown as read where they are, and loading would take them from under the
// reader.
export function shouldRevalidate({
  formData,
  defaultShouldRevalidate,
}: ShouldRevalidateFunctionArgs) {
  return formData?.get("intent") === "scrolled"
    ? false
    : defaultShouldRevalidate;
}

export default function FeedPage({ loaderData }: Route.ComponentProps) {
  const translate = useTranslations();
  const format = useFormatter();
  const { feed, page, preferences, awaitingFirstFetch, awaitingArticlePages } =
    loaderData;
  const refresh = useRefresh(feed.fetchedAt, feed.fetchFailure);
  useRefreshWhile(
    awaitingFirstFetch || awaitingArticlePages || refresh.awaiting,
  );
  return (
    <PageContainer>
      <PageHeader
        leading={
          <FeedAvatar
            feed={{ title: feed.label, iconUrl: feed.iconUrl }}
            size="lg"
          />
        }
        title={feed.label}
        description={
          <Group gap="md">
            <span>
              {translate("pages.feeds.detail.articleCount", {
                count: feed.articleCount,
              })}
            </span>
            {feed.paused ? (
              <Badge variant="light" color="gray" size="sm">
                {translate("pages.feeds.detail.paused")}
              </Badge>
            ) : feed.fetchFailure != null ? (
              <Badge variant="light" color="red" size="sm">
                {translate("pages.feeds.detail.fetchFailed")}
              </Badge>
            ) : (
              feed.fetchedAt != null && (
                <span>
                  {translate("pages.feeds.detail.fetchedAt", {
                    time: format.relativeTime(feed.fetchedAt, loaderData.now),
                  })}
                </span>
              )
            )}
            {feed.siteUrl != null && (
              <Anchor
                href={feed.siteUrl}
                target="_blank"
                rel="noopener noreferrer"
                size="sm"
                c="dimmed"
              >
                <Group gap={4} component="span">
                  {translate("pages.feeds.detail.openSite")}
                  <IconExternalLink size={14} />
                </Group>
              </Anchor>
            )}
          </Group>
        }
        actions={
          <Group gap="xs" wrap="nowrap">
            <ArticleListControls
              unreadOnly={preferences.unreadOnly}
              scope={{ feedId: feed.id }}
            />
            <FeedMenu
              feed={feed}
              folders={loaderData.folders}
              backlog={loaderData.backlog}
              refreshing={refresh.awaiting}
              onRefresh={() => refresh.start(false)}
              onFetchOlder={() => refresh.start(true)}
            />
          </Group>
        }
      />
      {page.articles.length > 0 ? (
        <ArticleList
          page={page}
          showFeed={false}
          listing={preferences.unreadOnly ? "unread" : "all"}
          readOnScroll={preferences.readOnScroll}
        />
      ) : awaitingFirstFetch ? (
        <EmptyState
          mt="xl"
          icon={<Loader size="sm" />}
          title={translate("pages.feeds.detail.fetching")}
          description={translate("pages.feeds.detail.fetchingDescription")}
        />
      ) : (
        <EmptyState
          mt="xl"
          icon={
            feed.articleCount > 0 ? (
              <IconChecks size={28} />
            ) : (
              <IconInbox size={28} />
            )
          }
          title={translate(
            feed.articleCount > 0
              ? "components.articleList.allRead"
              : "pages.feeds.detail.empty",
          )}
        />
      )}
    </PageContainer>
  );
}

// How long a fetch asked for is waited on before the page stops looking.
const refreshWindowMs = 30_000;

// Has the feed fetched now, and tells while the outcome is awaited: until the
// feed's fetch time or failure changes from what it was when asked.
function useRefresh(fetchedAt: Date | null, fetchFailure: string | null) {
  const { submit } = useFetcher();
  const seen = `${fetchedAt?.getTime() ?? ""}:${fetchFailure ?? ""}`;
  const [asked, setAsked] = useState<string | null>(null);
  useEffect(() => {
    if (asked == null) {
      return;
    }
    const timer = setTimeout(() => setAsked(null), refreshWindowMs);
    return () => clearTimeout(timer);
  }, [asked]);
  return {
    awaiting: asked != null && asked === seen,
    // older: for the next entries down the feed's list instead of its newest.
    start: (older: boolean) => {
      setAsked(seen);
      void submit(
        { intent: "refresh", ...(older ? { older: "true" } : {}) },
        { method: "post" },
      );
    },
  };
}
