import { Button, EmptyState } from "@mantine/core";
import { IconChecks, IconInbox, IconPlus } from "@tabler/icons-react";
import { Link, type ShouldRevalidateFunctionArgs } from "react-router";
import { useTranslations } from "use-intl";
import {
  ArticleList,
  ArticleListControls,
} from "@/app/_components/article-list";
import { pageTitle } from "@/app/_helpers/page-title";
import { readPreferences } from "@/app/_helpers/preferences";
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
  const preferences = await readPreferences(request);
  return {
    page: await listArticles(getPrisma(), {
      filter: { kind: "all" },
      unreadOnly: preferences.unreadOnly,
      cursor: cursorOf(request),
    }),
    preferences,
  };
}

// A list is not loaded again for the articles scrolled past in it: they are
// shown as read where they are, and loading would take them from under the
// reader.
export function shouldRevalidate({
  formData,
  defaultShouldRevalidate,
}: ShouldRevalidateFunctionArgs) {
  return formData?.get("intent") === "scrolled"
    ? false
    : defaultShouldRevalidate;
}

export default function ArticlesPage({ loaderData }: Route.ComponentProps) {
  const translate = useTranslations();
  const { page, preferences } = loaderData;
  return (
    <PageContainer>
      <PageHeader
        title={translate("pages.articles.title")}
        actions={<ArticleListControls unreadOnly={preferences.unreadOnly} />}
      />
      {page.articles.length === 0 && preferences.unreadOnly ? (
        <EmptyState
          mt="xl"
          icon={<IconChecks size={28} />}
          title={translate("components.articleList.allRead")}
        />
      ) : page.articles.length === 0 ? (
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
        <ArticleList
          page={page}
          listing={preferences.unreadOnly ? "unread" : "all"}
          readOnScroll={preferences.readOnScroll}
        />
      )}
    </PageContainer>
  );
}
