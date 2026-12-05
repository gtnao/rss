import { Button, EmptyState } from "@mantine/core";
import { IconDownload, IconHighlight } from "@tabler/icons-react";
import { Link } from "react-router";
import { useTranslations } from "use-intl";
import { pageTitle } from "@/app/_helpers/page-title";
import { routes } from "@/app/_helpers/routes";
import { PageContainer } from "@/components/page-container";
import { PageHeader } from "@/components/page-header";
import { getTranslations } from "@/i18n/translate";
import { getPrisma } from "@/prisma/client";
import { listHighlightedArticles } from "@/queries/highlight";
import type { Route } from "./+types/page";
import classes from "./page.module.css";

export function meta() {
  return [{ title: pageTitle(getTranslations()("pages.highlights.title")) }];
}

export async function loader() {
  return { articles: await listHighlightedArticles(getPrisma()) };
}

// Every passage the reader marked and every note they made, by article.
export default function HighlightsPage({ loaderData }: Route.ComponentProps) {
  const translate = useTranslations("pages.highlights");
  const { articles } = loaderData;
  return (
    <PageContainer width="reading">
      <PageHeader
        title={translate("title")}
        actions={
          articles.length > 0 && (
            <Button
              component="a"
              href={routes.highlights.export}
              download
              variant="default"
              size="xs"
              leftSection={<IconDownload size={15} />}
            >
              {translate("export")}
            </Button>
          )
        }
      />
      {articles.length === 0 ? (
        <EmptyState
          mt="xl"
          icon={<IconHighlight size={28} />}
          title={translate("empty")}
          description={translate("emptyDescription")}
        />
      ) : (
        <ul className={classes.articles}>
          {articles.map((article) => (
            <li key={article.id} className={classes.article}>
              <Link
                to={routes.articles.detail(article.id)}
                className={classes.title}
              >
                {article.title}
              </Link>
              <ul className={classes.highlights}>
                {article.highlights.map((highlight) => (
                  <li key={highlight.id}>
                    {highlight.text !== "" && (
                      <blockquote className={classes.quote}>
                        {highlight.text}
                      </blockquote>
                    )}
                    {highlight.comments.map((comment) => (
                      <p key={comment.id} className={classes.note}>
                        {comment.text}
                      </p>
                    ))}
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ul>
      )}
    </PageContainer>
  );
}
