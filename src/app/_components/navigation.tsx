import { Divider, NavLink, ScrollArea, Stack, Text } from "@mantine/core";
import { Link, useLocation } from "react-router";
import { useTranslations } from "use-intl";
import { routes } from "@/app/_helpers/routes";

type Props = { feeds: { id: string; title: string }[] };

export function Navigation({ feeds }: Props) {
  const translate = useTranslations();
  const { pathname } = useLocation();
  return (
    <Stack gap="xs" h="100%">
      <Text fw={700} px="sm" py="xs" visibleFrom="md">
        {translate("app.name")}
      </Text>
      <NavLink
        component={Link}
        to={routes.articles.list}
        label={translate("navigation.allArticles")}
        active={pathname === routes.articles.list}
      />
      <Divider label={translate("navigation.feeds")} labelPosition="left" />
      <ScrollArea flex={1}>
        {feeds.map((feed) => (
          <NavLink
            key={feed.id}
            component={Link}
            to={routes.feeds.detail(feed.id)}
            label={feed.title}
            active={pathname === routes.feeds.detail(feed.id)}
          />
        ))}
      </ScrollArea>
      <NavLink
        component={Link}
        to={routes.feeds.new}
        label={translate("navigation.addFeed")}
        active={pathname === routes.feeds.new}
      />
    </Stack>
  );
}
