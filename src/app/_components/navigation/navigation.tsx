import { ActionIcon, Group, ScrollArea, Text, Tooltip } from "@mantine/core";
import {
  IconBookmark,
  IconChartBar,
  IconHighlight,
  IconInbox,
  IconListDetails,
  IconMessages,
  IconNews,
  IconPaperclip,
  IconPlus,
  IconSearch,
  IconSettings,
  IconStar,
  IconThumbUp,
} from "@tabler/icons-react";
import type { ReactNode } from "react";
import { Link, useLocation } from "react-router";
import { useFormatter, useTranslations } from "use-intl";
import { ColorSchemeToggle } from "@/app/_components/color-scheme-toggle";
import { routes } from "@/app/_helpers/routes";
import {
  FeedTree,
  type NavigationFeed,
  type NavigationFolder,
} from "./feed-tree";
import classes from "./navigation.module.css";
import { NewFolderButton } from "./new-folder-button";
import { RefreshFeedsButton } from "./refresh-feeds-button";

type Props = {
  folders: NavigationFolder[];
  // The feeds in no folder.
  feeds: NavigationFeed[];
  unreadCount: number;
  // Of the articles the reader clipped.
  clipUnreadCount: number;
  // Of the unread articles that suit the reader's interests.
  recommendedCount: number;
  // Whether there is a model to ask.
  aiAvailable: boolean;
};

export function Navigation({
  folders,
  feeds,
  unreadCount,
  clipUnreadCount,
  recommendedCount,
  aiAvailable,
}: Props) {
  const translate = useTranslations();
  return (
    <div className={classes.root}>
      <Group gap="sm" px="sm" h={56} wrap="nowrap">
        <img src="/icon.svg" alt="" width={30} height={30} />
        <Text fw={800} fz="lg">
          {translate("app.name")}
        </Text>
      </Group>

      {/* All of it scrolls as one, so that on a short screen the feeds are
          not left a sliver under the rest. Their heading stays in view. */}
      <ScrollArea flex={1} mx={-4} px={4} type="hover">
        <Item
          to={routes.articles.list}
          icon={<IconInbox size={18} />}
          label={translate("navigation.allArticles")}
          count={unreadCount}
        />
        <Item
          to={routes.search}
          icon={<IconSearch size={18} />}
          label={translate("navigation.search")}
        />
        {/* Written by a model: not offered where there is none. */}
        {aiAvailable && (
          <Item
            to={routes.digests}
            icon={<IconNews size={18} />}
            label={translate("navigation.digests")}
          />
        )}
        {/* Only once there is something to recommend: a reader who has the
          app make no recommendations never sees it. */}
        {recommendedCount > 0 && (
          <Item
            to={routes.articles.recommended}
            icon={<IconThumbUp size={18} />}
            label={translate("navigation.recommended")}
            count={recommendedCount}
          />
        )}
        <Item
          to={routes.articles.favorites}
          icon={<IconStar size={18} />}
          label={translate("navigation.favorites")}
        />
        <Item
          to={routes.articles.readLater}
          icon={<IconBookmark size={18} />}
          label={translate("navigation.readLater")}
        />
        <Item
          to={routes.clips.list}
          icon={<IconPaperclip size={18} />}
          label={translate("navigation.clips")}
          count={clipUnreadCount}
        />
        <Item
          to={routes.highlights.list}
          icon={<IconHighlight size={18} />}
          label={translate("navigation.highlights")}
        />
        <Item
          to={routes.chats.list}
          icon={<IconMessages size={18} />}
          label={translate("navigation.chats")}
        />

        <Group
          className={classes.feedsHeader}
          gap={2}
          pl="sm"
          pr={4}
          wrap="nowrap"
        >
          <Text
            fz="xs"
            fw={700}
            c="dimmed"
            tt="uppercase"
            lts="0.04em"
            style={{ flex: 1 }}
          >
            {translate("navigation.feeds")}
          </Text>
          <Tooltip label={translate("navigation.manageFeeds")}>
            <ActionIcon
              component={Link}
              to={routes.feeds.manage}
              variant="subtle"
              color="gray"
              size="sm"
              aria-label={translate("navigation.manageFeeds")}
            >
              <IconListDetails size={15} />
            </ActionIcon>
          </Tooltip>
          <RefreshFeedsButton />
          <NewFolderButton />
          <Tooltip label={translate("navigation.addFeed")}>
            <ActionIcon
              component={Link}
              to={routes.feeds.new}
              variant="subtle"
              color="gray"
              size="sm"
              aria-label={translate("navigation.addFeed")}
            >
              <IconPlus size={15} />
            </ActionIcon>
          </Tooltip>
        </Group>

        {feeds.length === 0 && folders.length === 0 ? (
          <Text fz="sm" c="dimmed" px="sm" py="xs">
            {translate("navigation.noFeeds")}
          </Text>
        ) : (
          <FeedTree folders={folders} feeds={feeds} />
        )}
      </ScrollArea>

      <Group gap="xs" pt="xs" wrap="nowrap">
        <div style={{ flex: 1, minWidth: 0 }}>
          <Item
            to={routes.settings}
            icon={<IconSettings size={18} />}
            label={translate("navigation.settings")}
          />
        </div>
        <Tooltip label={translate("navigation.usage")}>
          <ActionIcon
            component={Link}
            to={routes.usage}
            variant="subtle"
            color="gray"
            size="lg"
            aria-label={translate("navigation.usage")}
          >
            <IconChartBar size={18} />
          </ActionIcon>
        </Tooltip>
        <ColorSchemeToggle />
      </Group>
    </div>
  );
}

function Item(props: {
  to: string;
  icon: ReactNode;
  label: string;
  // How many unread articles it leads to. Not shown when none.
  count?: number;
  // Shown as set aside, as a paused feed is.
  muted?: boolean;
}) {
  const { pathname } = useLocation();
  const format = useFormatter();
  return (
    <Link
      to={props.to}
      className={classes.item}
      data-active={pathname === props.to || undefined}
      data-muted={props.muted || undefined}
      aria-current={pathname === props.to ? "page" : undefined}
    >
      <span className={classes.icon}>{props.icon}</span>
      <span className={classes.label}>{props.label}</span>
      {props.count != null && props.count > 0 && (
        <span className={classes.count}>{format.number(props.count)}</span>
      )}
    </Link>
  );
}
