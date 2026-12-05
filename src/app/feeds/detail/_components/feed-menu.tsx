import {
  ActionIcon,
  Button,
  Divider,
  Group,
  Menu,
  Modal,
  Stack,
  Text,
  TextInput,
} from "@mantine/core";
import { useDisclosure } from "@mantine/hooks";
import { notifications } from "@mantine/notifications";
import {
  IconCheck,
  IconDots,
  IconFolder,
  IconHistory,
  IconInfoCircle,
  IconLanguage,
  IconPencil,
  IconPlayerPause,
  IconPlayerPlay,
  IconRefresh,
  IconSparkles,
  IconTrash,
} from "@tabler/icons-react";
import { useEffect, useState } from "react";
import { useFetcher } from "react-router";
import { useTranslations } from "use-intl";
import { NewFolderForm } from "@/app/_components/navigation/new-folder-button";
import { useTranslationLanguageName } from "@/app/_helpers/use-content-language";
import { Form } from "@/components/form";
import { feedNameLength } from "@/domain/feed";
import { FeedInfo } from "../../_components/feed-info";

type Props = {
  feed: {
    // As the feed names itself, and as the reader named it.
    title: string;
    name: string | null;
    paused: boolean;
    // Whether its articles are translated, and summarized, as they arrive.
    autoTranslate: boolean;
    autoSummarize: boolean;
    id: string;
    folderId: string | null;
    // The address it is fetched from, which is what following it again
    // takes.
    url: string;
    linkPattern: string | null;
    fetchIntervalMinutes: number | null;
    createdAt: Date;
  };
  folders: { id: string; name: string }[];
  // How many of its articles have no translation, and no summary, yet.
  backlog: { untranslated: number; unsummarized: number };
  refreshing: boolean;
  onRefresh: () => void;
  // Takes the next entries the feed lists past those taken already.
  onFetchOlder: () => void;
};

// What can be done with a feed: fetching it now, naming it, pausing it and
// removing it.
export function FeedMenu({
  feed,
  folders,
  backlog,
  refreshing,
  onRefresh,
  onFetchOlder,
}: Props) {
  const translate = useTranslations("pages.feeds.detail.menu");
  const language = useTranslationLanguageName();
  const pausing = useFetcher();
  const automating = useFetcher();
  const catchingUp = useFetcher<{ ok: true; caughtUp?: number }>();
  const caughtUp = catchingUp.data?.caughtUp;
  useEffect(() => {
    if (caughtUp != null) {
      notifications.show({
        message: translate("existing.queued", { count: caughtUp }),
      });
    }
  }, [caughtUp, translate]);
  const [renaming, rename] = useDisclosure();
  const [deleting, confirmDelete] = useDisclosure();
  const [moving, move] = useDisclosure();
  const [showingInfo, info] = useDisclosure();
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
            leftSection={<IconHistory size={16} />}
            onClick={onFetchOlder}
          >
            {translate("fetchOlder")}
          </Menu.Item>
          <Menu.Item
            leftSection={<IconPencil size={16} />}
            onClick={rename.open}
          >
            {translate("rename")}
          </Menu.Item>
          <Menu.Item leftSection={<IconFolder size={16} />} onClick={move.open}>
            {translate("move")}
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
          <Menu.Item
            leftSection={<IconInfoCircle size={16} />}
            onClick={info.open}
          >
            {translate("info")}
          </Menu.Item>
          <Menu.Divider />
          <Menu.Label>{translate("automation")}</Menu.Label>
          {(
            [
              ["translate", feed.autoTranslate, IconLanguage],
              ["summarize", feed.autoSummarize, IconSparkles],
            ] as const
          ).map(([kind, set, Icon]) => {
            // Shown as chosen from the click, before the server has
            // answered.
            const pending =
              automating.formData?.get("kind") === kind
                ? automating.formData.get("on") === "true"
                : null;
            const on = pending ?? set;
            return (
              <Menu.Item
                key={kind}
                leftSection={<Icon size={16} />}
                rightSection={on ? <IconCheck size={16} /> : null}
                closeMenuOnClick={false}
                aria-checked={on}
                role="menuitemcheckbox"
                onClick={() =>
                  void automating.submit(
                    { intent: "automate", kind, on: String(!on) },
                    { method: "post" },
                  )
                }
              >
                {kind === "translate"
                  ? translate("auto.translate", { language })
                  : translate("auto.summarize")}
              </Menu.Item>
            );
          })}
          {(backlog.untranslated > 0 || backlog.unsummarized > 0) && (
            <>
              <Menu.Divider />
              <Menu.Label>{translate("existing.label")}</Menu.Label>
              {backlog.untranslated > 0 && (
                <Menu.Item
                  leftSection={<IconLanguage size={16} />}
                  disabled={catchingUp.state !== "idle"}
                  onClick={() =>
                    void catchingUp.submit(
                      { intent: "catchUp", kind: "translate" },
                      { method: "post" },
                    )
                  }
                >
                  {translate("existing.translate", {
                    count: backlog.untranslated,
                  })}
                </Menu.Item>
              )}
              {backlog.unsummarized > 0 && (
                <Menu.Item
                  leftSection={<IconSparkles size={16} />}
                  disabled={catchingUp.state !== "idle"}
                  onClick={() =>
                    void catchingUp.submit(
                      { intent: "catchUp", kind: "summarize" },
                      { method: "post" },
                    )
                  }
                >
                  {translate("existing.summarize", {
                    count: backlog.unsummarized,
                  })}
                </Menu.Item>
              )}
            </>
          )}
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
        opened={showingInfo}
        onClose={info.close}
        title={translate("info")}
      >
        <FeedInfo feed={feed} />
      </Modal>
      <Modal opened={moving} onClose={move.close} title={translate("move")}>
        <MoveForm feed={feed} folders={folders} onDone={move.close} />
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

// Puts the feed in one of the folders, in none, or in a new one.
function MoveForm(props: {
  feed: Props["feed"];
  folders: Props["folders"];
  onDone: () => void;
}) {
  const translate = useTranslations("pages.feeds.detail.menu");
  const fetcher = useFetcher<{ ok: boolean }>();
  const { onDone } = props;
  const done = fetcher.state === "idle" && fetcher.data?.ok === true;
  useEffect(() => {
    if (done) {
      onDone();
    }
  }, [done, onDone]);
  const options = [{ id: "", name: translate("noFolder") }, ...props.folders];
  return (
    <Stack gap="md">
      <Stack gap={4}>
        {options.map((option) => {
          const current = (props.feed.folderId ?? "") === option.id;
          return (
            <Button
              key={option.id}
              variant={current ? "light" : "subtle"}
              color={current ? undefined : "gray"}
              justify="space-between"
              fullWidth
              rightSection={current ? <IconCheck size={16} /> : <span />}
              disabled={fetcher.state !== "idle"}
              onClick={() =>
                current
                  ? onDone()
                  : void fetcher.submit(
                      { intent: "move", folderId: option.id },
                      { method: "post" },
                    )
              }
            >
              {option.name}
            </Button>
          );
        })}
      </Stack>
      <Divider label={translate("newFolder")} labelPosition="left" />
      <NewFolderForm feedId={props.feed.id} onDone={onDone} />
    </Stack>
  );
}
