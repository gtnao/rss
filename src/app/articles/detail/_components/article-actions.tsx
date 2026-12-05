import { ActionIcon, Menu, Text, Tooltip } from "@mantine/core";
import {
  IconBookmark,
  IconBookmarkFilled,
  IconCircle,
  IconCircleCheck,
  IconExternalLink,
  IconLanguage,
  IconMessage,
  IconPlus,
  IconSparkles,
  IconStar,
  IconStarFilled,
} from "@tabler/icons-react";
import type { ReactNode } from "react";
import { Link } from "react-router";
import { useTranslations } from "use-intl";
import { routes } from "@/app/_helpers/routes";

type Toggle = { on: boolean; set: (on: boolean) => void };

type Props = {
  url: string;
  read: Toggle;
  favorite: Toggle;
  readLater: Toggle;
  translation: {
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
  // Without content there is nothing to translate or summarize.
  hasContent: boolean;
};

// What can be done with the article being read, in the bar above it.
export function ArticleActions(props: Props) {
  const translate = useTranslations("pages.articles.detail");
  const { read, favorite, readLater, translation, summary } = props;
  return (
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
      {props.hasContent && (
        <>
          <Action
            label={translate(
              translation.shown == null
                ? "translate"
                : translation.shown
                  ? "showOriginal"
                  : "showTranslation",
            )}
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
      <Menu position="bottom-end" width={260}>
        <Menu.Target>
          <ActionIcon
            variant={props.chats.length > 0 ? "light" : "default"}
            size="lg"
            aria-label={translate("chat")}
          >
            <IconMessage size={17} />
          </ActionIcon>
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
              component={Link}
              to={routes.chats.detail(chat.id)}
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
