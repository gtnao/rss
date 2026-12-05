import { Outlet, useLocation, useMatches } from "react-router";
import { useTranslations } from "use-intl";
import { Navigation } from "@/app/_components/navigation";
import { SidebarLayout } from "@/components/sidebar-layout";
import { feedLabel } from "@/domain/feed";
import { getPrisma } from "@/prisma/client";
import { countUnreadArticles } from "@/queries/article";
import { listFeeds } from "@/queries/feed";
import type { Route } from "./+types/layout";

export async function loader() {
  const db = getPrisma();
  const [feeds, unread] = await Promise.all([
    listFeeds(db),
    countUnreadArticles(db),
  ]);
  return {
    feeds: feeds.map((feed) => ({
      id: feed.id,
      title: feedLabel(feed),
      iconUrl: feed.iconUrl,
      paused: feed.pausedAt != null,
    })),
    unread,
  };
}

export default function AppLayout({ loaderData }: Route.ComponentProps) {
  const translate = useTranslations();
  const location = useLocation();
  const immersive = useMatches().some(
    (match) => (match.handle as { immersive?: boolean } | undefined)?.immersive,
  );
  return (
    <SidebarLayout
      title={translate("app.name")}
      openLabel={translate("navigation.open")}
      navbar={
        <Navigation feeds={loaderData.feeds} unread={loaderData.unread} />
      }
      locationKey={location.key}
      withHeader={!immersive}
    >
      <Outlet />
    </SidebarLayout>
  );
}
