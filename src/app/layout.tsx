import { Outlet, useLocation, useMatches } from "react-router";
import { useTranslations } from "use-intl";
import { Navigation } from "@/app/_components/navigation";
import { SidebarLayout } from "@/components/sidebar-layout";
import { getPrisma } from "@/prisma/client";
import { listFeeds } from "@/queries/feed";
import type { Route } from "./+types/layout";

export async function loader() {
  return { feeds: await listFeeds(getPrisma()) };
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
      navbar={<Navigation feeds={loaderData.feeds} />}
      locationKey={location.key}
      withHeader={!immersive}
    >
      <Outlet />
    </SidebarLayout>
  );
}
