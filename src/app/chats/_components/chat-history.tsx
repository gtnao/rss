import { ActionIcon, Menu, Text } from "@mantine/core";
import { IconDots, IconFileText, IconTrash } from "@tabler/icons-react";
import { Link } from "react-router";
import { useFormatter, useTranslations } from "use-intl";
import { routes } from "@/app/_helpers/routes";
import classes from "./chat-history.module.css";

type Props = {
  chats: {
    id: string;
    title: string | null;
    updatedAt: Date;
    article: { id: string; title: string } | null;
  }[];
  // The conversation open now.
  currentId: string | null;
  now: Date;
  onOpen?: () => void;
  onDelete: (chatId: string) => void;
};

// The conversations had so far, latest first: each leads to itself.
export function ChatHistory(props: Props) {
  const translate = useTranslations();
  const format = useFormatter();
  if (props.chats.length === 0) {
    return (
      <Text size="sm" c="dimmed" p="sm">
        {translate("pages.chats.empty")}
      </Text>
    );
  }
  return (
    <ul className={classes.list}>
      {props.chats.map((chat) => (
        <li
          key={chat.id}
          className={classes.row}
          data-current={chat.id === props.currentId || undefined}
        >
          <Link
            to={routes.chats.detail(chat.id)}
            className={classes.link}
            aria-current={chat.id === props.currentId ? "page" : undefined}
            onClick={props.onOpen}
          >
            <span className={classes.title}>
              {chat.title ?? translate("pages.chats.untitled")}
            </span>
            <span className={classes.meta}>
              <time dateTime={chat.updatedAt.toISOString()}>
                {format.relativeTime(chat.updatedAt, props.now)}
              </time>
              {chat.article != null && (
                <>
                  <IconFileText size={12} />
                  <span className={classes.article}>{chat.article.title}</span>
                </>
              )}
            </span>
          </Link>
          <Menu position="bottom-end">
            <Menu.Target>
              <ActionIcon
                variant="subtle"
                color="gray"
                size="sm"
                className={classes.menu}
                aria-label={translate("pages.chats.menu")}
              >
                <IconDots size={15} />
              </ActionIcon>
            </Menu.Target>
            <Menu.Dropdown>
              <Menu.Item
                color="red"
                leftSection={<IconTrash size={16} />}
                onClick={() => props.onDelete(chat.id)}
              >
                {translate("actions.delete")}
              </Menu.Item>
            </Menu.Dropdown>
          </Menu>
        </li>
      ))}
    </ul>
  );
}
