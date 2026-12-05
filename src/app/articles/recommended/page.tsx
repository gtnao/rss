import { IconThumbUp } from "@tabler/icons-react";
import { useTranslations } from "use-intl";
import { pageTitle } from "@/app/_helpers/page-title";
import { cursorOf } from "@/app/_helpers/routes";
import { getTranslations } from "@/i18n/translate";
import { getPrisma } from "@/prisma/client";
import { listArticles } from "@/queries/article";
import { MarkedArticlesPage } from "../_components/marked-articles-page";
import type { Route } from "./+types/page";

export function meta() {
  return [
    { title: pageTitle(getTranslations()("pages.articles.recommended.title")) },
  ];
}

export async function loader({ request }: Route.LoaderArgs) {
  return {
    page: await listArticles(getPrisma(), {
      filter: { kind: "recommended" },
      cursor: cursorOf(request),
    }),
  };
}

export default function RecommendedPage({ loaderData }: Route.ComponentProps) {
  const translate = useTranslations();
  return (
    <MarkedArticlesPage
      title={translate("pages.articles.recommended.title")}
      page={loaderData.page}
      showRecommendation
      empty={{
        icon: <IconThumbUp size={28} />,
        title: translate("pages.articles.recommended.empty"),
        description: translate("pages.articles.recommended.emptyDescription"),
      }}
    />
  );
}
