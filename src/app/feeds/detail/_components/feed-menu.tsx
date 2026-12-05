import {
  ActionIcon,
  Button,
  Group,
  Menu,
  Modal,
  Stack,
  Text,
  TextInput,
} from "@mantine/core";
import { useDisclosure } from "@mantine/hooks";
import {
  IconDots,
  IconPencil,
  IconPlayerPause,
  IconPlayerPlay,
  IconRefresh,
  IconTrash,
} from "@tabler/icons-react";
import { useEffect, useState } from "react";
import { useFetcher } from "react-router";
import { useTranslations } from "use-intl";
import { Form } from "@/components/form";
import { feedNameLength } from "@/domain/feed";

type Props = {
  feed: {
    // As the feed names itself, and as the reader named it.
    title: string;
    name: string | null;
    paused: boolean;
  };
  refreshing: boolean;
  onRefresh: () => void;
};

// What can be done with a feed: fetching it now, naming it, pausing it and
// removing it.
export function FeedMenu({ feed, refreshing, onRefresh }: Props) {
  const translate = useTranslations("pages.feeds.detail.menu");
  const pausing = useFetcher();
  const [renaming, rename] = useDisclosure();
  const [deleting, confirmDelete] = useDisclosure();
  return (
    <>
      <Menu position="bottom-end" width={220}>
        <Menu.Target>
          <ActionIcon
            variant="default"
            size="lg"
            aria-label={translate("open")}
            loading={refreshing}
          >
            <IconDots size={17} />
          </ActionIcon>
        </Menu.Target>
        <Menu.Dropdown>
          <Menu.Item
            leftSection={<IconRefresh size={16} />}
            onClick={onRefresh}
          >
            {translate("refresh")}
          </Menu.Item>
          <Menu.Item
            leftSection={<IconPencil size={16} />}
            onClick={rename.open}
          >
            {translate("rename")}
          </Menu.Item>
          <Menu.Item
            leftSection={
              feed.paused ? (
                <IconPlayerPlay size={16} />
              ) : (
                <IconPlayerPause size={16} />
              )
            }
            onClick={() =>
              void pausing.submit(
                { intent: "pause", paused: String(!feed.paused) },
                { method: "post" },
              )
            }
          >
            {translate(feed.paused ? "resume" : "pause")}
          </Menu.Item>
          <Menu.Divider />
          <Menu.Item
            color="red"
            leftSection={<IconTrash size={16} />}
            onClick={confirmDelete.open}
          >
            {translate("delete")}
          </Menu.Item>
        </Menu.Dropdown>
      </Menu>

      <Modal
        opened={renaming}
        onClose={rename.close}
        title={translate("rename")}
      >
        <RenameForm feed={feed} onDone={rename.close} />
      </Modal>
      <Modal
        opened={deleting}
        onClose={confirmDelete.close}
        title={translate("deleteTitle")}
      >
        <DeleteConfirmation onCancel={confirmDelete.close} />
      </Modal>
    </>
  );
}

function RenameForm(props: { feed: Props["feed"]; onDone: () => void }) {
  const translate = useTranslations();
  const fetcher = useFetcher<{ ok: boolean }>();
  const [name, setName] = useState(props.feed.name ?? "");
  const { onDone } = props;
  const done = fetcher.state === "idle" && fetcher.data?.ok === true;
  useEffect(() => {
    if (done) {
      onDone();
    }
  }, [done, onDone]);
  return (
    <Form
      onSubmit={(event) => {
        event.preventDefault();
        void fetcher.submit({ intent: "rename", name }, { method: "post" });
      }}
    >
      <Stack gap="md">
        <TextInput
          data-autofocus
          label={translate("models.feed.fields.name")}
          description={translate("pages.feeds.detail.menu.renameDescription")}
          // What it is called when left empty.
          placeholder={props.feed.title}
          maxLength={feedNameLength.max}
          value={name}
          onChange={(event) => setName(event.currentTarget.value)}
        />
        <Group justify="flex-end">
          <Button variant="default" onClick={onDone}>
            {translate("actions.cancel")}
          </Button>
          <Button type="submit" loading={fetcher.state !== "idle"}>
            {translate("actions.save")}
          </Button>
        </Group>
      </Stack>
    </Form>
  );
}

function DeleteConfirmation(props: { onCancel: () => void }) {
  const translate = useTranslations();
  const fetcher = useFetcher();
  return (
    <Stack gap="md">
      <Text size="sm">
        {translate("pages.feeds.detail.menu.deleteDescription")}
      </Text>
      <Group justify="flex-end">
        <Button variant="default" onClick={props.onCancel}>
          {translate("actions.cancel")}
        </Button>
        <Button
          color="red"
          loading={fetcher.state !== "idle"}
          onClick={() =>
            void fetcher.submit({ intent: "delete" }, { method: "post" })
          }
        >
          {translate("actions.delete")}
        </Button>
      </Group>
    </Stack>
  );
}
