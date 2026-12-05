import { Button } from "@mantine/core";
import { IconPaperclip, IconPlus } from "@tabler/icons-react";
import { Link } from "react-router";
import { useTranslations } from "use-intl";
import { pageTitle } from "@/app/_helpers/page-title";
import { cursorOf, routes } from "@/app/_helpers/routes";
import { MarkedArticlesPage } from "@/app/articles/_components/marked-articles-page";
import { getTranslations } from "@/i18n/translate";
import { getPrisma } from "@/prisma/client";
import { listArticles } from "@/queries/article";
import type { Route } from "./+types/page";

export function meta() {
  return [{ title: pageTitle(getTranslations()("pages.clips.title")) }];
}

export async function loader({ request }: Route.LoaderArgs) {
  return {
    page: await listArticles(getPrisma(), {
      filter: { kind: "clip" },
      cursor: cursorOf(request),
    }),
  };
}

export default function ClipsPage({ loaderData }: Route.ComponentProps) {
  const translate = useTranslations();
  const add = (
    <Button
      component={Link}
      to={routes.clips.new()}
      leftSection={<IconPlus size={16} />}
    >
      {translate("pages.clips.add")}
    </Button>
  );
  return (
    <MarkedArticlesPage
      title={translate("pages.clips.title")}
      actions={add}
      page={loaderData.page}
      empty={{
        icon: <IconPaperclip size={28} />,
        title: translate("pages.clips.empty"),
        description: translate("pages.clips.emptyDescription"),
      }}
    />
  );
}
