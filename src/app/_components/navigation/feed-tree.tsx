import { IconChevronRight, IconFolder } from "@tabler/icons-react";
import type { ReactNode } from "react";
import { Link, useFetcher, useLocation } from "react-router";
import { useFormatter, useTranslations } from "use-intl";
import { FeedAvatar } from "@/app/_components/feed-avatar";
import { routes } from "@/app/_helpers/routes";
import { type SortableHandle, SortableList } from "@/components/sortable-list";
import classes from "./navigation.module.css";

export type NavigationFeed = {
  id: string;
  title: string;
  iconUrl: string | null;
  paused: boolean;
  unreadCount: number;
};

export type NavigationFolder = {
  id: string;
  name: string;
  collapsed: boolean;
  feeds: NavigationFeed[];
};

type Props = {
  folders: NavigationFolder[];
  // The feeds in no folder.
  feeds: NavigationFeed[];
};

// The folders with their feeds, then the feeds in no folder. Folders are put
// in order by dragging them, and feeds within their folder.
export function FeedTree({ folders, feeds }: Props) {
  const translate = useTranslations("navigation");
  const ordering = useFetcher();
  const collapsing = useFetcher();
  const reorder = (values: Record<string, string>) =>
    void ordering.submit(values, {
      method: "post",
      action: routes.folders.manage,
    });
  const reorderFeeds = (ids: string[]) =>
    reorder({ intent: "reorderFeeds", feedIds: ids.join(",") });
  // Shown as set from the click, before the server has answered.
  const pending = collapsing.formData;
  const isCollapsed = (folder: NavigationFolder) =>
    pending?.get("folderId") === folder.id
      ? pending.get("collapsed") === "true"
      : folder.collapsed;
  return (
    <>
      <SortableList
        items={folders}
        onReorder={(ids) =>
          reorder({ intent: "reorder", folderIds: ids.join(",") })
        }
      >
        {(folder, handle) => {
          const collapsed = isCollapsed(folder);
          return (
            <>
              <Row
                to={routes.folders.detail(folder.id)}
                handle={handle}
                label={folder.name}
                count={folder.feeds.reduce(
                  (sum, feed) => sum + feed.unreadCount,
                  0,
                )}
                icon={
                  <button
                    type="button"
                    className={classes.toggle}
                    data-expanded={!collapsed || undefined}
                    aria-expanded={!collapsed}
                    aria-label={translate(
                      collapsed ? "expandFolder" : "collapseFolder",
                    )}
                    onClick={(event) => {
                      // The row is a link, and this is not where it leads.
                      event.preventDefault();
                      event.stopPropagation();
                      void collapsing.submit(
                        { folderId: folder.id, collapsed: String(!collapsed) },
                        { method: "post", action: routes.preferences },
                      );
                    }}
                  >
                    <IconChevronRight size={14} className={classes.chevron} />
                    <IconFolder size={16} className={classes.folder} />
                  </button>
                }
              />
              {!collapsed && (
                <div className={classes.nested}>
                  <SortableList items={folder.feeds} onReorder={reorderFeeds}>
                    {(feed, feedHandle) => (
                      <FeedRow feed={feed} handle={feedHandle} />
                    )}
                  </SortableList>
                </div>
              )}
            </>
          );
        }}
      </SortableList>
      <SortableList items={feeds} onReorder={reorderFeeds}>
        {(feed, handle) => <FeedRow feed={feed} handle={handle} />}
      </SortableList>
    </>
  );
}

function FeedRow(props: { feed: NavigationFeed; handle: SortableHandle }) {
  const { feed } = props;
  return (
    <Row
      to={routes.feeds.detail(feed.id)}
      handle={props.handle}
      icon={<FeedAvatar feed={feed} size="xs" />}
      label={feed.title}
      count={feed.unreadCount}
      muted={feed.paused}
    />
  );
}

function Row(props: {
  to: string;
  handle: SortableHandle;
  icon: ReactNode;
  label: string;
  count: number;
  muted?: boolean;
}) {
  const { pathname } = useLocation();
  const format = useFormatter();
  const { ref, ...handle } = props.handle;
  return (
    <div ref={ref} {...handle} className={classes.handle}>
      <Link
        to={props.to}
        className={classes.item}
        data-active={pathname === props.to || undefined}
        data-muted={props.muted || undefined}
        aria-current={pathname === props.to ? "page" : undefined}
        // Dragged as a row, not as a link to be dropped elsewhere.
        draggable={false}
      >
        <span className={classes.icon}>{props.icon}</span>
        <span className={classes.label}>{props.label}</span>
        {props.count > 0 && (
          <span className={classes.count}>{format.number(props.count)}</span>
        )}
      </Link>
    </div>
  );
}
