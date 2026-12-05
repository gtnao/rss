import { Anchor, EmptyState, Group, Loader } from "@mantine/core";
import { IconChecks, IconExternalLink, IconInbox } from "@tabler/icons-react";
import { data, type ShouldRevalidateFunctionArgs } from "react-router";
import { useTranslations } from "use-intl";
import {
  ArticleList,
  ArticleListControls,
} from "@/app/_components/article-list";
import { FeedAvatar } from "@/app/_components/feed-avatar";
import { pageTitle } from "@/app/_helpers/page-title";
import { readPreferences } from "@/app/_helpers/preferences";
import { cursorOf } from "@/app/_helpers/routes";
import { useRefreshWhile } from "@/app/_helpers/use-refresh-while";
import { PageContainer } from "@/components/page-container";
import { PageHeader } from "@/components/page-header";
import { getPrisma } from "@/prisma/client";
import { listArticles } from "@/queries/article";
import { findFeed } from "@/queries/feed";
import type { Route } from "./+types/page";

// How long after a feed is added its first fetch is still expected.
const firstFetchWindowMs = 60_000;

export function meta({ loaderData }: Route.MetaArgs) {
  return loaderData == null
    ? []
    : [{ title: pageTitle(loaderData.feed.title) }];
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
      title: feed.title,
      siteUrl: feed.siteUrl,
      iconUrl: feed.iconUrl,
      articleCount: feed._count.entries,
    },
    page,
    preferences,
    awaitingFirstFetch:
      feed._count.entries === 0 &&
      Date.now() - feed.createdAt.getTime() < firstFetchWindowMs,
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
  const { feed, page, preferences, awaitingFirstFetch } = loaderData;
  useRefreshWhile(awaitingFirstFetch);
  return (
    <PageContainer>
      <PageHeader
        leading={<FeedAvatar feed={feed} size="lg" />}
        title={feed.title}
        description={
          <Group gap="md">
            <span>
              {translate("pages.feeds.detail.articleCount", {
                count: feed.articleCount,
              })}
            </span>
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
          <ArticleListControls
            unreadOnly={preferences.unreadOnly}
            feedId={feed.id}
          />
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
