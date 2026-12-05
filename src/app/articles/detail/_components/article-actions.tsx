import {
  ActionIcon,
  Button,
  Group,
  Menu,
  Modal,
  Stack,
  Text,
  Tooltip,
} from "@mantine/core";
import { useDisclosure } from "@mantine/hooks";
import {
  IconBookmark,
  IconBookmarkFilled,
  IconCircle,
  IconCircleCheck,
  IconExternalLink,
  IconLanguage,
  IconMessage,
  IconPaperclip,
  IconPlus,
  IconSparkles,
  IconStar,
  IconStarFilled,
} from "@tabler/icons-react";
import { type ReactNode, useState } from "react";
import { useTranslations } from "use-intl";
import { useTranslationLanguageName } from "@/app/_helpers/use-content-language";

type Toggle = { on: boolean; set: (on: boolean) => void };

type Props = {
  url: string;
  read: Toggle;
  favorite: Toggle;
  readLater: Toggle;
  clip: Toggle;
  // The article is there only as a clip: taking the clip off removes it.
  onlyClip: boolean;
  translation: {
    // Whether to offer one: not for an article in the reader's own
    // language, unless it has one already.
    offered: boolean;
    // Null until the article has been translated.
    shown: boolean | null;
    pending: boolean;
    request: () => void;
    show: (shown: boolean) => void;
  };
  summary: {
    shown: boolean | null;
    pending: boolean;
    request: () => void;
    show: (shown: boolean) => void;
  };
  // The conversations about the article, and how a new one is begun.
  chats: { id: string; title: string | null }[];
  onNewChat: () => void;
  // Opens a conversation had before, beside the article.
  onOpenChat: (chatId: string) => void;
  // Without content there is nothing to translate or summarize.
  hasContent: boolean;
};

// What can be done with the article being read, in the bar above it.
export function ArticleActions(props: Props) {
  const translate = useTranslations("pages.articles.detail");
  const [chatMenuOpened, setChatMenuOpened] = useState(false);
  const common = useTranslations("actions");
  const language = useTranslationLanguageName();
  const { read, favorite, readLater, clip, translation, summary } = props;
  const [removing, confirmRemove] = useDisclosure();
  return (
    <>
      <ActionIcon.Group>
        <Action
          label={translate(read.on ? "markUnread" : "markRead")}
          active={false}
          onClick={() => read.set(!read.on)}
        >
          {read.on ? <IconCircleCheck size={17} /> : <IconCircle size={17} />}
        </Action>
        <Action
          label={translate(favorite.on ? "removeFavorite" : "addFavorite")}
          active={favorite.on}
          onClick={() => favorite.set(!favorite.on)}
        >
          {favorite.on ? <IconStarFilled size={17} /> : <IconStar size={17} />}
        </Action>
        <Action
          label={translate(readLater.on ? "removeReadLater" : "addReadLater")}
          active={readLater.on}
          onClick={() => readLater.set(!readLater.on)}
        >
          {readLater.on ? (
            <IconBookmarkFilled size={17} />
          ) : (
            <IconBookmark size={17} />
          )}
        </Action>
        <Action
          label={translate(
            !clip.on ? "addClip" : props.onlyClip ? "deleteClip" : "removeClip",
          )}
          active={clip.on}
          onClick={() =>
            clip.on && props.onlyClip
              ? confirmRemove.open()
              : clip.set(!clip.on)
          }
        >
          <IconPaperclip size={17} />
        </Action>
        {props.hasContent && (
          <>
            {translation.offered && (
              <Action
                label={
                  translation.shown == null
                    ? translate("translate", { language })
                    : translate(
                        translation.shown ? "showOriginal" : "showTranslation",
                      )
                }
                active={translation.shown === true}
                loading={translation.pending}
                onClick={() =>
                  translation.shown == null
                    ? translation.request()
                    : translation.show(!translation.shown)
                }
              >
                <IconLanguage size={17} />
              </Action>
            )}
            <Action
              label={translate(
                summary.shown == null
                  ? "summarize"
                  : summary.shown
                    ? "hideSummary"
                    : "showSummary",
              )}
              active={summary.shown === true}
              loading={summary.pending}
              onClick={() =>
                summary.shown == null
                  ? summary.request()
                  : summary.show(!summary.shown)
              }
            >
              <IconSparkles size={17} />
            </Action>
          </>
        )}
        <Menu
          position="bottom-end"
          width={260}
          opened={chatMenuOpened}
          onChange={setChatMenuOpened}
        >
          <Menu.Target>
            {/* Not over the menu it opens. */}
            <Tooltip label={translate("chat")} disabled={chatMenuOpened}>
              <ActionIcon
                variant={props.chats.length > 0 ? "light" : "default"}
                size="lg"
                aria-label={translate("chat")}
              >
                <IconMessage size={17} />
              </ActionIcon>
            </Tooltip>
          </Menu.Target>
          <Menu.Dropdown>
            <Menu.Item
              leftSection={<IconPlus size={16} />}
              onClick={props.onNewChat}
            >
              {translate("newChat")}
            </Menu.Item>
            {props.chats.length > 0 && <Menu.Divider />}
            {props.chats.map((chat) => (
              <Menu.Item
                key={chat.id}
                onClick={() => props.onOpenChat(chat.id)}
              >
                <Text span inherit truncate display="block">
                  {chat.title ?? translate("untitledChat")}
                </Text>
              </Menu.Item>
            ))}
          </Menu.Dropdown>
        </Menu>
        <Tooltip label={translate("openOriginal")}>
          <ActionIcon
            component="a"
            href={props.url}
            target="_blank"
            rel="noopener noreferrer"
            variant="default"
            size="lg"
            aria-label={translate("openOriginal")}
          >
            <IconExternalLink size={17} />
          </ActionIcon>
        </Tooltip>
      </ActionIcon.Group>
      <Modal
        opened={removing}
        onClose={confirmRemove.close}
        title={translate("deleteClip")}
      >
        <Stack gap="md">
          <Text size="sm">{translate("deleteClipDescription")}</Text>
          <Group justify="flex-end" gap="sm">
            <Button variant="default" onClick={confirmRemove.close}>
              {common("cancel")}
            </Button>
            <Button
              color="red"
              onClick={() => {
                confirmRemove.close();
                clip.set(false);
              }}
            >
              {common("delete")}
            </Button>
          </Group>
        </Stack>
      </Modal>
    </>
  );
}

function Action(props: {
  label: string;
  active: boolean;
  loading?: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <Tooltip label={props.label}>
      <ActionIcon
        variant={props.active ? "light" : "default"}
        size="lg"
        aria-label={props.label}
        aria-pressed={props.active}
        loading={props.loading}
        onClick={props.onClick}
      >
        {props.children}
      </ActionIcon>
    </Tooltip>
  );
}
