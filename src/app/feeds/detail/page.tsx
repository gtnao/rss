import { Anchor, EmptyState, Group, Loader } from "@mantine/core";
import { IconExternalLink, IconInbox } from "@tabler/icons-react";
import { data } from "react-router";
import { useTranslations } from "use-intl";
import { ArticleList } from "@/app/_components/article-list";
import { FeedAvatar } from "@/app/_components/feed-avatar";
import { pageTitle } from "@/app/_helpers/page-title";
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

export async function loader({ params }: Route.LoaderArgs) {
  const db = getPrisma();
  const feed = await findFeed(db, { id: params.feedId });
  if (feed == null) {
    throw data(null, { status: 404 });
  }
  const articles = await listArticles(db, { feedId: feed.id });
  return {
    feed: {
      title: feed.title,
      siteUrl: feed.siteUrl,
      iconUrl: feed.iconUrl,
      articleCount: feed._count.entries,
    },
    articles,
    awaitingFirstFetch:
      articles.length === 0 &&
      Date.now() - feed.createdAt.getTime() < firstFetchWindowMs,
  };
}

export default function FeedPage({ loaderData }: Route.ComponentProps) {
  const translate = useTranslations();
  const { feed, articles, awaitingFirstFetch } = loaderData;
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
      />
      {articles.length > 0 ? (
        <ArticleList articles={articles} showFeed={false} />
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
          icon={<IconInbox size={28} />}
          title={translate("pages.feeds.detail.empty")}
        />
      )}
    </PageContainer>
  );
}
