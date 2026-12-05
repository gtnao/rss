import {
  ActionIcon,
  Button,
  Group,
  SegmentedControl,
  Text,
  Tooltip,
} from "@mantine/core";
import { notifications } from "@mantine/notifications";
import { IconChecks } from "@tabler/icons-react";
import { useEffect } from "react";
import { useFetcher } from "react-router";
import { useTranslations } from "use-intl";
import { noteAllRead } from "@/app/_helpers/article-marks";
import { routes } from "@/app/_helpers/routes";
import { ListLayoutSwitch } from "./list-layout";

type Props = {
  unreadOnly: boolean;
  // The feed or the folder whose articles the list shows. Left out for a
  // list of all.
  scope?: { feedId: string } | { folderId: string };
};

type Marked = { ok: true; marked?: { at: string; count: number } };

// What a list of articles offers above it: showing the unread only, and
// marking all of it read.
export function ArticleListControls({ unreadOnly, scope }: Props) {
  const translate = useTranslations("components.articleList");
  const preference = useFetcher();
  const marking = useFetcher<Marked>();
  // Shown as chosen from the click, before the server has answered.
  const pending = preference.formData?.get("unreadOnly");
  const shown = pending == null ? unreadOnly : pending === "true";

  const marked = marking.data?.ok === true ? marking.data.marked : undefined;
  useEffect(() => {
    if (marked == null) {
      return;
    }
    noteAllRead();
    if (marked.count === 0) {
      return;
    }
    const id = `marked-${marked.at}`;
    notifications.show({
      id,
      message: (
        <Group justify="space-between" wrap="nowrap">
          <Text size="sm">
            {translate("markedAllRead", { count: marked.count })}
          </Text>
          <UndoButton markedAt={marked.at} notificationId={id} />
        </Group>
      ),
      autoClose: 8_000,
    });
  }, [marked, translate]);

  return (
    <Group gap="xs" wrap="nowrap">
      <ListLayoutSwitch />
      <SegmentedControl
        size="xs"
        value={shown ? "unread" : "all"}
        onChange={(value) =>
          void preference.submit(
            { unreadOnly: String(value === "unread") },
            { method: "post", action: routes.preferences },
          )
        }
        data={[
          { value: "all", label: translate("all") },
          { value: "unread", label: translate("unreadOnly") },
        ]}
      />
      <Tooltip label={translate("markAllRead")}>
        <ActionIcon
          variant="default"
          size="lg"
          aria-label={translate("markAllRead")}
          loading={marking.state !== "idle"}
          onClick={() =>
            void marking.submit(
              { intent: "all", ...scope },
              { method: "post", action: routes.articles.reads },
            )
          }
        >
          <IconChecks size={17} />
        </ActionIcon>
      </Tooltip>
    </Group>
  );
}

// Lives in the notification, which outlasts the list that raised it.
function UndoButton(props: { markedAt: string; notificationId: string }) {
  const translate = useTranslations("actions");
  const fetcher = useFetcher();
  return (
    <Button
      variant="subtle"
      size="compact-sm"
      loading={fetcher.state !== "idle"}
      onClick={async () => {
        await fetcher.submit(
          { intent: "undoAll", markedAt: props.markedAt },
          { method: "post", action: routes.articles.reads },
        );
        noteAllRead();
        notifications.hide(props.notificationId);
      }}
    >
      {translate("undo")}
    </Button>
  );
}
