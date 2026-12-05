import { EmptyState, TextInput } from "@mantine/core";
import { IconSearch } from "@tabler/icons-react";
import { Form } from "react-router";
import { useTranslations } from "use-intl";
import { ArticleList } from "@/app/_components/article-list";
import { pageTitle } from "@/app/_helpers/page-title";
import { PageContainer } from "@/components/page-container";
import { PageHeader } from "@/components/page-header";
import { getTranslations } from "@/i18n/translate";
import { getPrisma } from "@/prisma/client";
import {
  foundArticleLimit,
  listArticles,
  searchArticles,
} from "@/queries/article";
import type { Route } from "./+types/page";

// Names, in the page's address, what is searched for.
const queryParam = "q";
const queryLength = 200;

export function meta() {
  return [{ title: pageTitle(getTranslations()("pages.search.title")) }];
}

export async function loader({ request }: Route.LoaderArgs) {
  const query = (new URL(request.url).searchParams.get(queryParam) ?? "")
    .trim()
    .slice(0, queryLength);
  if (query === "") {
    return { query, page: null };
  }
  const db = getPrisma();
  const found = await searchArticles(db, { query, limit: foundArticleLimit });
  return {
    query,
    page: await listArticles(db, {
      filter: { kind: "found", articleIds: found.map((article) => article.id) },
      cursor: null,
    }),
  };
}

// Finds the articles that say the words given, anywhere in their text.
export default function SearchPage({ loaderData }: Route.ComponentProps) {
  const translate = useTranslations("pages.search");
  const { query, page } = loaderData;
  return (
    <PageContainer>
      <PageHeader title={translate("title")} />
      <Form method="get" role="search">
        <TextInput
          // Starts over with what was searched for when that changes.
          key={query}
          name={queryParam}
          type="search"
          size="md"
          autoFocus={query === ""}
          defaultValue={query}
          maxLength={queryLength}
          leftSection={<IconSearch size={18} />}
          aria-label={translate("placeholder")}
          placeholder={translate("placeholder")}
        />
      </Form>
      {page == null ? (
        <EmptyState
          mt="xl"
          icon={<IconSearch size={28} />}
          title={translate("start")}
          description={translate("startDescription")}
        />
      ) : page.articles.length === 0 ? (
        <EmptyState
          mt="xl"
          icon={<IconSearch size={28} />}
          title={translate("empty")}
          description={translate("emptyDescription")}
        />
      ) : (
        <ArticleList page={page} />
      )}
    </PageContainer>
  );
}
