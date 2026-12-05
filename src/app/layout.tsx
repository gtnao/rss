import { Outlet, useLocation, useMatches } from "react-router";
import { useTranslations } from "use-intl";
import { KeyboardShortcutHelp } from "@/app/_components/keyboard-shortcuts";
import { Navigation } from "@/app/_components/navigation";
import { readPreferences } from "@/app/_helpers/preferences";
import { SidebarLayout } from "@/components/sidebar-layout";
import { getAiProviders } from "@/di/ai-providers";
import { feedLabel } from "@/domain/feed";
import { translationLanguageOf } from "@/domain/settings";
import { getPrisma } from "@/prisma/client";
import { countUnreadArticles } from "@/queries/article";
import { listFeeds, listFolders } from "@/queries/feed";
import { readSettings } from "@/queries/setting";
import type { Route } from "./+types/layout";

export async function loader({ request }: Route.LoaderArgs) {
  const db = getPrisma();
  const [feeds, folders, unread, preferences, settings] = await Promise.all([
    listFeeds(db),
    listFolders(db),
    countUnreadArticles(db),
    readPreferences(request),
    readSettings(db),
  ]);
  const feedsIn = (folderId: string | null) =>
    feeds
      .filter((feed) => feed.folderId === folderId)
      .map((feed) => ({
        id: feed.id,
        title: feedLabel(feed),
        iconUrl: feed.iconUrl,
        paused: feed.pausedAt != null,
        unreadCount: unread.byFeed[feed.id] ?? 0,
      }));
  return {
    folders: folders.map((folder) => ({
      id: folder.id,
      name: folder.name,
      collapsed: preferences.collapsedFolderIds.includes(folder.id),
      feeds: feedsIn(folder.id),
    })),
    feeds: feedsIn(null),
    unreadCount: unread.total,
    clipUnreadCount: unread.clipped,
    recommendedCount: unread.recommended,
    // Whether there is a model to ask: what only one can do is not offered
    // without.
    aiAvailable: getAiProviders().length > 0,
    keyboardShortcuts: preferences.keyboardShortcuts,
    // How much of each article a list shows.
    translationLanguage: translationLanguageOf(settings),
    listLayout: settings.listLayout,
    listLines: {
      excerpt: settings.listExcerptLines,
      summary: settings.listSummaryLines,
    },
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
        <Navigation
          folders={loaderData.folders}
          feeds={loaderData.feeds}
          unreadCount={loaderData.unreadCount}
          clipUnreadCount={loaderData.clipUnreadCount}
          recommendedCount={loaderData.recommendedCount}
          aiAvailable={loaderData.aiAvailable}
        />
      }
      locationKey={location.key}
      withHeader={!immersive}
    >
      <Outlet />
      <KeyboardShortcutHelp />
    </SidebarLayout>
  );
}
