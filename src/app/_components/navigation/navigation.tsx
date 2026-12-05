import {
  ActionIcon,
  Group,
  ScrollArea,
  Text,
  ThemeIcon,
  Tooltip,
} from "@mantine/core";
import {
  IconBookmark,
  IconInbox,
  IconPlus,
  IconRss,
  IconSettings,
  IconStar,
} from "@tabler/icons-react";
import type { ReactNode } from "react";
import { Link, useLocation } from "react-router";
import { useFormatter, useTranslations } from "use-intl";
import { ColorSchemeToggle } from "@/app/_components/color-scheme-toggle";
import { FeedAvatar } from "@/app/_components/feed-avatar";
import { routes } from "@/app/_helpers/routes";
import classes from "./navigation.module.css";
import { RefreshFeedsButton } from "./refresh-feeds-button";

type Props = {
  feeds: {
    id: string;
    title: string;
    iconUrl: string | null;
    paused: boolean;
  }[];
  unread: { total: number; byFeed: Record<string, number> };
};

export function Navigation({ feeds, unread }: Props) {
  const translate = useTranslations();
  return (
    <div className={classes.root}>
      <Group gap="sm" px="sm" h={56} wrap="nowrap">
        <ThemeIcon size={30} radius="md">
          <IconRss size={18} stroke={2.4} />
        </ThemeIcon>
        <Text fw={800} fz="lg">
          {translate("app.name")}
        </Text>
      </Group>

      <Item
        to={routes.articles.list}
        icon={<IconInbox size={18} />}
        label={translate("navigation.allArticles")}
        count={unread.total}
      />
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

      <Group gap={2} pl="sm" pr={4} mt="lg" mb={4} wrap="nowrap">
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
        <RefreshFeedsButton />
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
      <ScrollArea flex={1} mx={-4} px={4} type="hover">
        {feeds.length === 0 ? (
          <Text fz="sm" c="dimmed" px="sm" py="xs">
            {translate("navigation.noFeeds")}
          </Text>
        ) : (
          feeds.map((feed) => (
            <Item
              key={feed.id}
              to={routes.feeds.detail(feed.id)}
              icon={<FeedAvatar feed={feed} size="xs" />}
              label={feed.title}
              count={unread.byFeed[feed.id] ?? 0}
              muted={feed.paused}
            />
          ))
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
