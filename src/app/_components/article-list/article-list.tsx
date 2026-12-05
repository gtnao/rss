import { Link } from "react-router";
import { useFormatter } from "use-intl";
import { routes } from "@/app/_helpers/routes";
import { RemoteImage } from "@/components/remote-image";
import classes from "./article-list.module.css";

type Props = {
  articles: {
    id: string;
    title: string;
    excerpt: string | null;
    imageUrl: string | null;
    publishedAt: Date | null;
    entries: { feed: { title: string } }[];
  }[];
  // Left out where every article is from the same feed.
  showFeed?: boolean;
};

export function ArticleList({ articles, showFeed = true }: Props) {
  const format = useFormatter();
  return (
    <ul className={classes.list}>
      {articles.map((article) => {
        const feed = showFeed ? article.entries[0]?.feed : undefined;
        return (
          <li key={article.id}>
            <Link
              to={routes.articles.detail(article.id)}
              className={classes.item}
            >
              <div className={classes.body}>
                <div className={classes.meta}>
                  {feed != null && (
                    <span className={classes.feed}>{feed.title}</span>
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
        );
      })}
    </ul>
  );
}
