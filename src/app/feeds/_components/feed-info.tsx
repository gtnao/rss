import {
  ActionIcon,
  CopyButton,
  Group,
  Stack,
  Text,
  Tooltip,
} from "@mantine/core";
import { IconCheck, IconCopy } from "@tabler/icons-react";
import { useFormatter, useTranslations } from "use-intl";
import { routes } from "@/app/_helpers/routes";
import { FeedIntervalSelect } from "./feed-interval-select";

type Props = {
  feed: {
    id: string;
    url: string;
    linkPattern: string | null;
    fetchIntervalMinutes: number | null;
    createdAt: Date;
  };
};

// What a feed is fetched from and how often: what following it again would
// take.
export function FeedInfo({ feed }: Props) {
  const translate = useTranslations("pages.feeds.detail.info");
  const translateAction = useTranslations("actions");
  const format = useFormatter();
  return (
    <Stack gap="md">
      <div>
        <Text size="sm" fw={500}>
          {translate(feed.linkPattern == null ? "feedUrl" : "pageUrl")}
        </Text>
        <Group gap="xs" wrap="nowrap" align="flex-start">
          <Text
            size="sm"
            c="dimmed"
            style={{ flex: 1, minWidth: 0, overflowWrap: "anywhere" }}
          >
            {feed.url}
          </Text>
          <CopyButton value={feed.url}>
            {({ copied, copy }) => (
              <Tooltip label={translateAction(copied ? "copied" : "copy")}>
                <ActionIcon
                  variant="default"
                  aria-label={translateAction("copy")}
                  onClick={copy}
                >
                  {copied ? <IconCheck size={15} /> : <IconCopy size={15} />}
                </ActionIcon>
              </Tooltip>
            )}
          </CopyButton>
        </Group>
        {feed.linkPattern != null && (
          <Text
            size="xs"
            c="dimmed"
            mt={4}
            style={{ overflowWrap: "anywhere" }}
          >
            {translate("linkPattern", { pattern: feed.linkPattern })}
          </Text>
        )}
      </div>
      <FeedIntervalSelect
        action={routes.feeds.detail(feed.id)}
        intervalMinutes={feed.fetchIntervalMinutes}
        label={translate("interval")}
      />
      <Text size="xs" c="dimmed">
        {translate("followedSince", {
          date: format.dateTime(feed.createdAt, { dateStyle: "medium" }),
        })}
      </Text>
    </Stack>
  );
}
