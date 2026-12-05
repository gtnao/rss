import { Loader } from "@mantine/core";
import { IconBookmarkFilled, IconStarFilled } from "@tabler/icons-react";
import { Link, useLocation } from "react-router";
import { useFormatter, useTranslations } from "use-intl";
import { routes } from "@/app/_helpers/routes";
import { RemoteImage } from "@/components/remote-image";
import type { ArticlePage } from "@/queries/article";
import classes from "./article-list.module.css";
import { usePagedArticles } from "./use-paged-articles";

type Props = {
  // The first page. The rest is loaded as the list is scrolled.
  page: ArticlePage;
  // Left out where every article is from the same feed.
  showFeed?: boolean;
};

export function ArticleList(props: Props) {
  // A list starts over wherever it is navigated to, the same page included.
  const { key } = useLocation();
  return <PagedList key={key} {...props} />;
}

function PagedList({ page, showFeed = true }: Props) {
  const format = useFormatter();
  const translate = useTranslations();
  const { articles, hasMore, end } = usePagedArticles(page);
  return (
    <>
      <ul className={classes.list}>
        {articles.map((article) => (
          <li key={article.id}>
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
                  {article.favorite && (
                    <IconStarFilled
                      size={12}
                      className={classes.mark}
                      aria-label={translate("models.article.marks.favorite")}
                    />
                  )}
                  {article.readLater && (
                    <IconBookmarkFilled
                      size={12}
                      className={classes.mark}
                      aria-label={translate("models.article.marks.readLater")}
                    />
                  )}
                </div>
                <h2 className={classes.title}>{article.title}</h2>
                {article.excerpt != null && (
                  <p className={classes.excerpt}>{article.excerpt}</p>
                )}
              </div>
              {article.imageUrl != null && (
                <RemoteImage src={article.imageUrl} className={classes.image} />
              )}
            </Link>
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
