import { EmptyState } from "@mantine/core";
import { data } from "react-router";
import { useTranslations } from "use-intl";
import { ArticleList } from "@/app/_components/article-list";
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
    feed: { title: feed.title },
    articles,
    awaitingFirstFetch:
      articles.length === 0 &&
      Date.now() - feed.createdAt.getTime() < firstFetchWindowMs,
  };
}

export default function FeedPage({ loaderData }: Route.ComponentProps) {
  const translate = useTranslations();
  useRefreshWhile(loaderData.awaitingFirstFetch);
  return (
    <PageContainer>
      <PageHeader title={loaderData.feed.title} />
      {loaderData.articles.length > 0 ? (
        <ArticleList articles={loaderData.articles} />
      ) : loaderData.awaitingFirstFetch ? (
        <EmptyState
          title={translate("pages.feeds.detail.fetching")}
          description={translate("pages.feeds.detail.fetchingDescription")}
        />
      ) : (
        <EmptyState title={translate("pages.feeds.detail.empty")} />
      )}
    </PageContainer>
  );
}
