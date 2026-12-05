import { EmptyState } from "@mantine/core";
import { useTranslations } from "use-intl";
import { ArticleList } from "@/app/_components/article-list";
import { pageTitle } from "@/app/_helpers/page-title";
import { PageContainer } from "@/components/page-container";
import { PageHeader } from "@/components/page-header";
import { getTranslations } from "@/i18n/translate";
import { getPrisma } from "@/prisma/client";
import { listArticles } from "@/queries/article";
import type { Route } from "./+types/page";

export function meta() {
  return [{ title: pageTitle(getTranslations()("pages.articles.title")) }];
}

export async function loader() {
  return { articles: await listArticles(getPrisma(), {}) };
}

export default function ArticlesPage({ loaderData }: Route.ComponentProps) {
  const translate = useTranslations();
  return (
    <PageContainer>
      <PageHeader title={translate("pages.articles.title")} />
      {loaderData.articles.length === 0 ? (
        <EmptyState
          title={translate("pages.articles.empty")}
          description={translate("pages.articles.emptyDescription")}
        />
      ) : (
        <ArticleList articles={loaderData.articles} />
      )}
    </PageContainer>
  );
}
