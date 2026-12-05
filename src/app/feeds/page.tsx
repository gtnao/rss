import { Anchor, Badge, Button, Group, Table, Text } from "@mantine/core";
import { Link, useFetcher } from "react-router";
import { useFormatter, useTranslations } from "use-intl";
import { FeedAvatar } from "@/app/_components/feed-avatar";
import { pageTitle } from "@/app/_helpers/page-title";
import { routes } from "@/app/_helpers/routes";
import { PageContainer } from "@/components/page-container";
import { PageHeader } from "@/components/page-header";
import { feedLabel } from "@/domain/feed";
import { feedHistoryDays } from "@/domain/feed-schedule";
import { getTranslations } from "@/i18n/translate";
import { getPrisma } from "@/prisma/client";
import { listFeedHealth } from "@/queries/feed";
import { FeedIntervalSelect } from "./_components/feed-interval-select";
import { OpmlActions } from "./_components/opml-actions";
import type { Route } from "./+types/page";

export function meta() {
  return [{ title: pageTitle(getTranslations()("pages.feeds.manage.title")) }];
}

export async function loader() {
  const now = new Date();
  const feeds = await listFeedHealth(getPrisma(), { now });
  return {
    now,
    feeds: feeds.map((feed) => ({
      id: feed.id,
      label: feedLabel(feed),
      iconUrl: feed.iconUrl,
      folder: feed.folder?.name ?? null,
      paused: feed.pausedAt != null,
      fetchFailure: feed.fetchFailure,
      fetchIntervalMinutes: feed.fetchIntervalMinutes,
      suggestedIntervalMinutes: feed.suggestedIntervalMinutes,
      recentArticles: feed.recentArticles,
      openedArticles: feed.openedArticles,
      latestArticleAt: feed.latestArticleAt,
    })),
  };
}

// Every feed with how it has fared of late, to tell which to keep, pause or
// fetch less often.
export default function FeedsPage({ loaderData }: Route.ComponentProps) {
  const translate = useTranslations("pages.feeds.manage");
  const translateFeed = useTranslations("pages.feeds.detail");
  const translateInterval = useTranslations("components.feedInterval");
  const format = useFormatter();
  const scheduling = useFetcher();
  const intervalLabel = (minutes: number) =>
    minutes < 60
      ? translateInterval("minutes", { count: minutes })
      : translateInterval("hours", { count: minutes / 60 });
  return (
    <PageContainer>
      <PageHeader
        title={translate("title")}
        description={translate("description", { days: feedHistoryDays })}
        actions={<OpmlActions />}
      />
      <Table.ScrollContainer minWidth={760}>
        <Table verticalSpacing="sm" styles={{ th: { whiteSpace: "nowrap" } }}>
          <Table.Thead>
            <Table.Tr>
              <Table.Th>{translate("feed")}</Table.Th>
              <Table.Th>{translate("latest")}</Table.Th>
              <Table.Th ta="right">{translate("published")}</Table.Th>
              <Table.Th ta="right">{translate("opened")}</Table.Th>
              <Table.Th>{translate("interval")}</Table.Th>
            </Table.Tr>
          </Table.Thead>
          <Table.Tbody>
            {loaderData.feeds.map((feed) => {
              const suggested = feed.suggestedIntervalMinutes;
              return (
                <Table.Tr key={feed.id}>
                  <Table.Td>
                    <Group gap="sm" wrap="nowrap">
                      <FeedAvatar
                        feed={{ title: feed.label, iconUrl: feed.iconUrl }}
                      />
                      <div style={{ minWidth: 0 }}>
                        <Anchor
                          component={Link}
                          to={routes.feeds.detail(feed.id)}
                          size="sm"
                          fw={600}
                          c="inherit"
                        >
                          {feed.label}
                        </Anchor>
                        <Group gap="xs">
                          {feed.folder != null && (
                            <Text size="xs" c="dimmed">
                              {feed.folder}
                            </Text>
                          )}
                          {feed.paused ? (
                            <Badge variant="light" color="gray" size="xs">
                              {translateFeed("paused")}
                            </Badge>
                          ) : (
                            feed.fetchFailure != null && (
                              <Badge variant="light" color="red" size="xs">
                                {translateFeed("fetchFailed")}
                              </Badge>
                            )
                          )}
                        </Group>
                      </div>
                    </Group>
                  </Table.Td>
                  <Table.Td>
                    <Text size="sm" c="dimmed">
                      {feed.latestArticleAt == null
                        ? "—"
                        : format.relativeTime(
                            feed.latestArticleAt,
                            loaderData.now,
                          )}
                    </Text>
                  </Table.Td>
                  <Table.Td ta="right">
                    {format.number(feed.recentArticles)}
                  </Table.Td>
                  <Table.Td ta="right">
                    {feed.recentArticles === 0
                      ? "—"
                      : format.number(
                          feed.openedArticles / feed.recentArticles,
                          { style: "percent", maximumFractionDigits: 0 },
                        )}
                  </Table.Td>
                  <Table.Td>
                    <FeedIntervalSelect
                      action={routes.feeds.detail(feed.id)}
                      intervalMinutes={feed.fetchIntervalMinutes}
                    />
                    {suggested != null &&
                      feed.fetchIntervalMinutes == null &&
                      !feed.paused && (
                        <Group gap={6} mt={4}>
                          <Text size="xs" c="dimmed">
                            {translate("suggested", {
                              interval: intervalLabel(suggested),
                            })}
                          </Text>
                          <Button
                            variant="subtle"
                            size="compact-xs"
                            onClick={() =>
                              void scheduling.submit(
                                {
                                  intent: "schedule",
                                  intervalMinutes: String(suggested),
                                },
                                {
                                  method: "post",
                                  action: routes.feeds.detail(feed.id),
                                },
                              )
                            }
                          >
                            {translate("apply")}
                          </Button>
                        </Group>
                      )}
                  </Table.Td>
                </Table.Tr>
              );
            })}
          </Table.Tbody>
        </Table>
      </Table.ScrollContainer>
    </PageContainer>
  );
}
