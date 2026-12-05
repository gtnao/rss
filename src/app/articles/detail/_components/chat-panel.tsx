import { ActionIcon, Text, Tooltip } from "@mantine/core";
import { IconArrowsMaximize, IconX } from "@tabler/icons-react";
import type { ComponentProps } from "react";
import { Link } from "react-router";
import { useTranslations } from "use-intl";
import { routes } from "@/app/_helpers/routes";
import { Conversation } from "@/app/chats/_components/conversation";
import classes from "../page.module.css";

type ConversationProps = ComponentProps<typeof Conversation>;

type Props = {
  chat: ConversationProps["chat"] & {
    id: string;
    messages: ConversationProps["messages"];
  };
  onClose: () => void;
};

// The conversation about the article, beside it: with ways to its own page
// and to close it.
export function ChatPanel({ chat, onClose }: Props) {
  const translate = useTranslations();
  return (
    <aside className={classes.chat}>
      <Conversation
        key={chat.id}
        chat={chat}
        about="article"
        messages={chat.messages}
        variant="panel"
        header={(title) => (
          <div className={classes.chatBar}>
            <Text fw={650} size="sm" truncate style={{ flex: 1 }}>
              {title ?? translate("pages.chats.untitled")}
            </Text>
            <Tooltip label={translate("pages.articles.detail.chatPanel.full")}>
              <ActionIcon
                component={Link}
                to={routes.chats.detail(chat.id)}
                variant="subtle"
                color="gray"
                aria-label={translate("pages.articles.detail.chatPanel.full")}
              >
                <IconArrowsMaximize size={16} />
              </ActionIcon>
            </Tooltip>
            <Tooltip label={translate("pages.articles.detail.chatPanel.close")}>
              <ActionIcon
                variant="subtle"
                color="gray"
                aria-label={translate("pages.articles.detail.chatPanel.close")}
                onClick={onClose}
              >
                <IconX size={17} />
              </ActionIcon>
            </Tooltip>
          </div>
        )}
      />
    </aside>
  );
}
