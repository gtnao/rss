import { Text, Title } from "@mantine/core";
import { IconFileText } from "@tabler/icons-react";
import { data, Link } from "react-router";
import { useTranslations } from "use-intl";
import { pageTitle } from "@/app/_helpers/page-title";
import { routes } from "@/app/_helpers/routes";
import { getTranslations } from "@/i18n/translate";
import { getPrisma } from "@/prisma/client";
import { findChat } from "@/queries/chat";
import { storedMessage } from "@/usecases/chat/respond";
import { Conversation } from "../_components/conversation";
import type { Route } from "./+types/page";
import classes from "./page.module.css";

export function meta({ loaderData }: Route.MetaArgs) {
  return [
    {
      title: pageTitle(
        loaderData?.chat.title ?? getTranslations()("pages.chats.untitled"),
      ),
    },
  ];
}

export async function loader({ params }: Route.LoaderArgs) {
  const chat = await findChat(getPrisma(), { id: params.chatId });
  if (chat == null) {
    throw data(null, { status: 404 });
  }
  return {
    chat: { id: chat.id, title: chat.title, article: chat.article },
    messages: chat.messages.map(storedMessage),
  };
}

export default function ChatPage({ loaderData }: Route.ComponentProps) {
  const translate = useTranslations();
  const { chat } = loaderData;
  const article = chat.article;
  return (
    <Conversation
      // A conversation starts over wherever another one is navigated to.
      key={chat.id}
      chat={chat}
      about={article == null ? "general" : "article"}
      messages={loaderData.messages}
      variant="page"
      header={(title) => (
        <header className={classes.header}>
          <Title order={1} size="h3" style={{ overflowWrap: "anywhere" }}>
            {title ?? translate("pages.chats.untitled")}
          </Title>
          {article != null && (
            // Beside the article, where the conversation is had with it in
            // view.
            <Link
              to={routes.articles.chat(article.id, chat.id)}
              className={classes.article}
            >
              <IconFileText size={14} />
              <Text span inherit truncate>
                {article.title}
              </Text>
            </Link>
          )}
        </header>
      )}
    />
  );
}
