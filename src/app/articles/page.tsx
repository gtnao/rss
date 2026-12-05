import { Button, EmptyState } from "@mantine/core";
import { IconInbox, IconPlus } from "@tabler/icons-react";
import { Link } from "react-router";
import { useTranslations } from "use-intl";
import { ArticleList } from "@/app/_components/article-list";
import { pageTitle } from "@/app/_helpers/page-title";
import { cursorOf, routes } from "@/app/_helpers/routes";
import { PageContainer } from "@/components/page-container";
import { PageHeader } from "@/components/page-header";
import { getTranslations } from "@/i18n/translate";
import { getPrisma } from "@/prisma/client";
import { listArticles } from "@/queries/article";
import type { Route } from "./+types/page";

export function meta() {
  return [{ title: pageTitle(getTranslations()("pages.articles.title")) }];
}

export async function loader({ request }: Route.LoaderArgs) {
  return {
    page: await listArticles(getPrisma(), {
      filter: { kind: "all" },
      cursor: cursorOf(request),
    }),
  };
}

export default function ArticlesPage({ loaderData }: Route.ComponentProps) {
  const translate = useTranslations();
  return (
    <PageContainer>
      <PageHeader title={translate("pages.articles.title")} />
      {loaderData.page.articles.length === 0 ? (
        <EmptyState
          mt="xl"
          icon={<IconInbox size={28} />}
          title={translate("pages.articles.empty")}
          description={translate("pages.articles.emptyDescription")}
        >
          <EmptyState.Actions>
            <Button
              component={Link}
              to={routes.feeds.new}
              leftSection={<IconPlus size={16} />}
            >
              {translate("pages.articles.addFeed")}
            </Button>
          </EmptyState.Actions>
        </EmptyState>
      ) : (
        <ArticleList page={loaderData.page} />
      )}
    </PageContainer>
  );
}
