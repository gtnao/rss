import { Anchor, EmptyState, Group, Text } from "@mantine/core";
import { data } from "react-router";
import { useFormatter, useTranslations } from "use-intl";
import { pageTitle } from "@/app/_helpers/page-title";
import { useRefreshWhile } from "@/app/_helpers/use-refresh-while";
import { Markdown } from "@/components/markdown";
import { PageContainer } from "@/components/page-container";
import { PageHeader } from "@/components/page-header";
import { getArticleContentStore } from "@/di/article-content-store";
import { getPrisma } from "@/prisma/client";
import { findArticle } from "@/queries/article";
import type { Route } from "./+types/page";

// How long after an article is found its content is still expected.
const fetchWindowMs = 60_000;

export function meta({ loaderData }: Route.MetaArgs) {
  return loaderData == null
    ? []
    : [{ title: pageTitle(loaderData.article.title) }];
}

export async function loader({ params }: Route.LoaderArgs) {
  const article = await findArticle(getPrisma(), { id: params.articleId });
  if (article == null) {
    throw data(null, { status: 404 });
  }
  const content = await getArticleContentStore().get({
    articleId: article.id,
  });
  return {
    article: {
      url: article.url,
      title: article.title,
      publishedAt: article.publishedAt,
    },
    content,
    awaitingContent:
      content == null &&
      Date.now() - article.createdAt.getTime() < fetchWindowMs,
  };
}

export default function ArticlePage({ loaderData }: Route.ComponentProps) {
  const translate = useTranslations();
  const format = useFormatter();
  const { article, content, awaitingContent } = loaderData;
  useRefreshWhile(awaitingContent);
  return (
    <PageContainer>
      <PageHeader title={article.title} />
      <Group gap="md" mb="xl">
        {article.publishedAt != null && (
          <Text size="sm" c="dimmed">
            {format.dateTime(article.publishedAt, {
              dateStyle: "medium",
              timeStyle: "short",
            })}
          </Text>
        )}
        <Anchor
          href={article.url}
          target="_blank"
          rel="noopener noreferrer"
          size="sm"
        >
          {translate("pages.articles.detail.openOriginal")}
        </Anchor>
      </Group>
      {content != null ? (
        <Markdown
          codeCopyLabels={{
            copy: translate("actions.copy"),
            copied: translate("actions.copied"),
          }}
        >
          {content}
        </Markdown>
      ) : awaitingContent ? (
        <EmptyState
          title={translate("pages.articles.detail.fetching")}
          description={translate("pages.articles.detail.fetchingDescription")}
        />
      ) : (
        <EmptyState
          title={translate("pages.articles.detail.noContent")}
          description={translate("pages.articles.detail.noContentDescription")}
        />
      )}
    </PageContainer>
  );
}
