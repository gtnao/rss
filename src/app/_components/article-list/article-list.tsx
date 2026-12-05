import { Loader, VisuallyHidden } from "@mantine/core";
import {
  IconBookmarkFilled,
  IconHighlight,
  IconMessage,
  IconSparkles,
  IconStarFilled,
  IconThumbUpFilled,
} from "@tabler/icons-react";
import type { CSSProperties } from "react";
import { Link, useLocation, useRouteLoaderData } from "react-router";
import { useFormatter, useTranslations } from "use-intl";
import { useArticleMarks } from "@/app/_helpers/article-marks";
import { routes } from "@/app/_helpers/routes";
import type { loader as layoutLoader } from "@/app/layout";
import { RemoteImage } from "@/components/remote-image";
import type { ArticlePage } from "@/queries/article";
import classes from "./article-list.module.css";
import { ArticleRowActions } from "./article-row-actions";
import { useListLayout } from "./list-layout";
import { useListKeys } from "./use-list-keys";
import { usePagedArticles } from "./use-paged-articles";
import { useReadOnScroll } from "./use-read-on-scroll";

type Props = {
  // The first page. The rest is loaded as the list is scrolled.
  page: ArticlePage;
  // Left out where every article is from the same feed.
  showFeed?: boolean;
  // Tells one listing of the page from another, as all from unread only: a
  // list starts over when it changes.
  listing?: string;
  // Articles scrolled past count as read.
  readOnScroll?: boolean;
  // Says of each article why it suits the reader, where it was found to.
  // Elsewhere such an article is only marked.
  showRecommendation?: boolean;
};

// As many rows as a tall screen shows when a list opens.
const eagerImages = 10;

export function ArticleList(props: Props) {
  // A list starts over wherever it is navigated to, the same page included.
  const { key } = useLocation();
  const { generation } = useArticleMarks();
  const listKey = `${key}:${props.listing ?? ""}:${generation}`;
  return <PagedList key={listKey} {...props} listKey={listKey} />;
}

function PagedList({
  page,
  showFeed = true,
  readOnScroll = false,
  showRecommendation = false,
  listKey,
}: Props & { listKey: string }) {
  const format = useFormatter();
  const layout = useListLayout();
  const listLines =
    useRouteLoaderData<typeof layoutLoader>("layout")?.listLines;
  const translate = useTranslations();
  const { articles, hasMore, end } = usePagedArticles(page, listKey);
  const { isRead, isMarked } = useArticleMarks();
  const list = useReadOnScroll(readOnScroll, articles.length);
  const selectedId = useListKeys(articles);
  return (
    <>
      <ul
        className={classes.list}
        data-layout={layout}
        ref={list}
        style={
          {
            "--excerpt-lines": listLines?.excerpt,
            "--summary-lines": listLines?.summary,
          } as CSSProperties
        }
      >
        {articles.map((article, index) => (
          <li
            key={article.id}
            data-article-id={article.id}
            data-read={isRead(article) || undefined}
            // Where the keyboard stands.
            data-selected={article.id === selectedId || undefined}
          >
            <Link
              to={routes.articles.detail(article.id)}
              className={classes.item}
            >
              <div className={classes.body}>
                <div className={classes.meta}>
                  {showFeed && article.feed != null && (
                    <span className={classes.feed}>{article.feed.title}</span>
                  )}
                  {article.publishedAt != null && (
                    <time dateTime={article.publishedAt.toISOString()}>
                      {format.dateTime(article.publishedAt, {
                        month: "short",
                        day: "numeric",
                        hour: "numeric",
                        minute: "2-digit",
                      })}
                    </time>
                  )}
                  {article.sameStoryCount > 0 && (
                    <span className={classes.story}>
                      {translate("components.articleList.sameStory", {
                        count: article.sameStoryCount,
                      })}
                    </span>
                  )}
                  {article.highlightCount > 0 && (
                    <span
                      className={classes.notes}
                      title={translate("components.articleList.notes", {
                        highlights: article.highlightCount,
                        comments: article.commentCount,
                      })}
                    >
                      <IconHighlight size={12} aria-hidden />
                      {article.highlightCount}
                      {article.commentCount > 0 && (
                        <>
                          <IconMessage size={12} aria-hidden />
                          {article.commentCount}
                        </>
                      )}
                      <VisuallyHidden>
                        {translate("components.articleList.notes", {
                          highlights: article.highlightCount,
                          comments: article.commentCount,
                        })}
                      </VisuallyHidden>
                    </span>
                  )}
                  {isMarked(article, "favorite") && (
                    <IconStarFilled
                      size={12}
                      className={classes.mark}
                      aria-label={translate("models.article.marks.favorite")}
                    />
                  )}
                  {isMarked(article, "readLater") && (
                    <IconBookmarkFilled
                      size={12}
                      className={classes.mark}
                      aria-label={translate("models.article.marks.readLater")}
                    />
                  )}
                  {!showRecommendation && article.recommendation != null && (
                    <IconThumbUpFilled
                      size={12}
                      className={classes.mark}
                      aria-label={translate(
                        "components.articleList.recommended",
                      )}
                    />
                  )}
                </div>
                <h2 className={classes.title}>{article.title}</h2>
                {article.excerpt != null && (
                  <p
                    className={classes.excerpt}
                    data-summarized={article.summarized || undefined}
                  >
                    {article.summarized && (
                      <IconSparkles
                        size={14}
                        className={classes.summarized}
                        aria-label={translate(
                          "components.articleList.summarized",
                        )}
                      />
                    )}
                    {article.excerpt}
                  </p>
                )}
                {showRecommendation && article.recommendation != null && (
                  <p className={classes.reason}>
                    <IconThumbUpFilled size={13} aria-hidden />
                    {article.recommendation}
                  </p>
                )}
              </div>
              {article.imageUrl != null && (
                <RemoteImage
                  src={article.imageUrl}
                  className={classes.image}
                  eager={index < eagerImages}
                />
              )}
            </Link>
            <ArticleRowActions
              article={article}
              // Swiped into view on a touch screen: slid back out.
              onDone={() =>
                document
                  .querySelector(`li[data-article-id="${article.id}"]`)
                  ?.scrollTo({ left: 0, behavior: "smooth" })
              }
            />
          </li>
        ))}
      </ul>
      {hasMore && (
        <div ref={end} className={classes.more}>
          <Loader size="sm" />
        </div>
      )}
    </>
  );
}
