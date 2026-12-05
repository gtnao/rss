import {
  ActionIcon,
  Button,
  EmptyState,
  Group,
  Loader,
  Text,
  Title,
  Tooltip,
} from "@mantine/core";
import {
  IconArrowLeft,
  IconExternalLink,
  IconFileOff,
} from "@tabler/icons-react";
import { data, Link, useNavigate } from "react-router";
import { useFormatter, useTranslations } from "use-intl";
import { FeedAvatar } from "@/app/_components/feed-avatar";
import { pageTitle } from "@/app/_helpers/page-title";
import { routes } from "@/app/_helpers/routes";
import { useRefreshWhile } from "@/app/_helpers/use-refresh-while";
import { useScrolledPast } from "@/app/_helpers/use-scrolled-past";
import { Markdown } from "@/components/markdown";
import { PageContainer } from "@/components/page-container";
import { RemoteImage } from "@/components/remote-image";
import { StickyBar } from "@/components/sticky-bar";
import { getArticleContentStore } from "@/di/article-content-store";
import { getPrisma } from "@/prisma/client";
import { findArticle } from "@/queries/article";
import type { Route } from "./+types/page";
import classes from "./page.module.css";

// How long after an article is found its content is still expected.
const fetchWindowMs = 60_000;

// Read without the app's own header on a narrow screen: the bar leads back.
export const handle = { immersive: true };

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
      imageUrl: article.imageUrl,
      publishedAt: article.publishedAt,
      feed: article.entries[0]?.feed ?? null,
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
  const navigate = useNavigate();
  const { article, content, awaitingContent } = loaderData;
  useRefreshWhile(awaitingContent);
  const [title, titlePast] = useScrolledPast<HTMLHeadingElement>();
  const original = translate("pages.articles.detail.openOriginal");
  return (
    <article>
      <StickyBar>
        <Tooltip label={translate("navigation.back")}>
          <ActionIcon
            variant="subtle"
            color="gray"
            size="lg"
            aria-label={translate("navigation.back")}
            // Back to the list as it was scrolled, where there is one to go
            // back to.
            onClick={() =>
              window.history.state?.idx > 0
                ? navigate(-1)
                : navigate(routes.articles.list)
            }
          >
            <IconArrowLeft size={18} />
          </ActionIcon>
        </Tooltip>
        <Text
          fw={650}
          size="sm"
          truncate
          className={classes.barTitle}
          data-shown={titlePast || undefined}
          aria-hidden
        >
          {article.title}
        </Text>
        <Button
          component="a"
          href={article.url}
          target="_blank"
          rel="noopener noreferrer"
          variant="default"
          size="xs"
          rightSection={<IconExternalLink size={14} />}
        >
          {original}
        </Button>
      </StickyBar>

      {article.imageUrl != null && (
        <div className={classes.hero}>
          <div className={classes.backdrop} aria-hidden>
            <RemoteImage src={article.imageUrl} />
          </div>
          <RemoteImage src={article.imageUrl} className={classes.cover} />
        </div>
      )}

      <PageContainer width="reading">
        <header className={classes.header}>
          <Title order={1} className={classes.title} ref={title}>
            {article.title}
          </Title>
          <Group gap="sm" mt="md" wrap="nowrap">
            {article.feed != null && (
              <Link
                to={routes.feeds.detail(article.feed.id)}
                className={classes.feed}
              >
                <FeedAvatar feed={article.feed} size="xs" />
                <Text size="sm" fw={650} truncate>
                  {article.feed.title}
                </Text>
              </Link>
            )}
            {article.publishedAt != null && (
              <Text
                size="sm"
                c="dimmed"
                component="time"
                dateTime={article.publishedAt.toISOString()}
                style={{ flex: "none" }}
              >
                {format.dateTime(article.publishedAt, {
                  dateStyle: "medium",
                  timeStyle: "short",
                })}
              </Text>
            )}
          </Group>
        </header>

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
            mt="xl"
            icon={<Loader size="sm" />}
            title={translate("pages.articles.detail.fetching")}
            description={translate("pages.articles.detail.fetchingDescription")}
          />
        ) : (
          <EmptyState
            mt="xl"
            icon={<IconFileOff size={28} />}
            title={translate("pages.articles.detail.noContent")}
            description={translate(
              "pages.articles.detail.noContentDescription",
            )}
          >
            <EmptyState.Actions>
              <Button
                component="a"
                href={article.url}
                target="_blank"
                rel="noopener noreferrer"
                rightSection={<IconExternalLink size={16} />}
              >
                {original}
              </Button>
            </EmptyState.Actions>
          </EmptyState>
        )}
      </PageContainer>
    </article>
  );
}
