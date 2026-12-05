import {
  ActionIcon,
  Button,
  Drawer,
  Text,
  Title,
  Tooltip,
} from "@mantine/core";
import { useDisclosure } from "@mantine/hooks";
import { IconFileText, IconHistory, IconPlus } from "@tabler/icons-react";
import { useEffect, useState } from "react";
import { data, Link, redirect, useFetcher, useNavigate } from "react-router";
import { useTranslations } from "use-intl";
import { v7 as uuidv7 } from "uuid";
import { z } from "zod";
import { actionFailure } from "@/app/_helpers/action-result";
import { pageTitle } from "@/app/_helpers/page-title";
import { routes } from "@/app/_helpers/routes";
import { getTranslations } from "@/i18n/translate";
import { getPrisma } from "@/prisma/client";
import { findChat, listChats } from "@/queries/chat";
import { createChat } from "@/usecases/chat/create";
import { deleteChat } from "@/usecases/chat/delete";
import { storedMessage } from "@/usecases/chat/respond";
import { ChatHistory } from "./_components/chat-history";
import { Conversation } from "./_components/conversation";
import type { Route } from "./+types/page";
import classes from "./page.module.css";

const actionSchema = z.discriminatedUnion("intent", [
  z.object({
    intent: z.literal("create"),
    // The article the conversation is to be about.
    articleId: z.uuid().optional(),
    // Present to be told the conversation instead of being led to its
    // page: for one opened where the reader already is.
    stay: z.literal("true").optional(),
  }),
  z.object({ intent: z.literal("delete"), chatId: z.uuid() }),
]);

export function meta({ loaderData }: Route.MetaArgs) {
  const translate = getTranslations();
  return [
    {
      title: pageTitle(
        loaderData?.chat == null
          ? translate("pages.chats.title")
          : (loaderData.chat.title ?? translate("pages.chats.untitled")),
      ),
    },
  ];
}

// The conversation named, or none: a new one, which is kept once something
// is said in it.
export async function loader({ params }: Route.LoaderArgs) {
  const db = getPrisma();
  const [chats, chat] = await Promise.all([
    listChats(db),
    params.chatId == null ? null : findChat(db, { id: params.chatId }),
  ]);
  if (params.chatId != null && chat == null) {
    throw data(null, { status: 404 });
  }
  return {
    chats,
    now: new Date(),
    chat:
      chat == null
        ? null
        : { id: chat.id, title: chat.title, article: chat.article },
    messages: chat == null ? [] : chat.messages.map(storedMessage),
  };
}

export async function action({ request }: Route.ActionArgs) {
  const parsed = actionSchema.safeParse(
    Object.fromEntries(await request.formData()),
  );
  if (!parsed.success) {
    return actionFailure(getTranslations()("validation.invalid"));
  }
  if (parsed.data.intent === "delete") {
    await deleteChat({ input: { chatId: parsed.data.chatId } });
    return { ok: true as const };
  }
  const result = await createChat({
    input: { articleId: parsed.data.articleId ?? null },
  });
  if (!result.ok) {
    throw data(null, { status: 404 });
  }
  return parsed.data.stay === "true"
    ? { ok: true as const, chatId: result.chatId }
    : redirect(routes.chats.detail(result.chatId));
}

export default function ChatsPage({ loaderData }: Route.ComponentProps) {
  const translate = useTranslations();
  const navigate = useNavigate();
  const deleting = useFetcher();
  const [historyOpen, history] = useDisclosure();
  // What a new conversation will be kept under once something is said.
  const [draftId, setDraftId] = useState(() => uuidv7());
  const kept = loaderData.chat;
  useEffect(() => {
    // The new conversation was kept: the next new one is another.
    if (kept?.id === draftId) {
      setDraftId(uuidv7());
    }
  }, [kept?.id, draftId]);
  const chat = kept ?? { id: draftId, title: null, article: null };
  const article = chat.article;
  const startNew = () => {
    setDraftId(uuidv7());
    history.close();
    void navigate(routes.chats.list);
  };
  const historyList = (
    <ChatHistory
      chats={loaderData.chats}
      currentId={kept?.id ?? null}
      now={loaderData.now}
      onOpen={history.close}
      onDelete={(chatId) => {
        void deleting.submit(
          { intent: "delete", chatId },
          { method: "post", action: routes.chats.list },
        );
        if (chatId === kept?.id) {
          startNew();
        }
      }}
    />
  );
  const newButton = (
    <Button
      variant="default"
      size="xs"
      leftSection={<IconPlus size={15} />}
      onClick={startNew}
    >
      {translate("pages.chats.new")}
    </Button>
  );
  return (
    <div className={classes.layout}>
      <div className={classes.main}>
        <Conversation
          // A conversation starts over wherever another one is opened.
          key={chat.id}
          chat={chat}
          about={article == null ? "general" : "article"}
          messages={loaderData.messages}
          variant="page"
          onReply={() => {
            // Kept now: it is shown under its own address, and listed.
            if (kept == null) {
              void navigate(routes.chats.detail(chat.id), {
                replace: true,
                preventScrollReset: true,
              });
            }
          }}
          header={(title) => (
            <header className={classes.header}>
              <div className={classes.heading}>
                <Title order={1} size="h3" style={{ overflowWrap: "anywhere" }}>
                  {title ?? translate("pages.chats.new")}
                </Title>
                {article != null && (
                  // Beside the article, where the conversation is had with
                  // it in view.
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
              </div>
              <div className={classes.narrowOnly}>
                <ActionIcon.Group>
                  <Tooltip label={translate("pages.chats.history")}>
                    <ActionIcon
                      variant="default"
                      size="lg"
                      aria-label={translate("pages.chats.history")}
                      onClick={history.open}
                    >
                      <IconHistory size={17} />
                    </ActionIcon>
                  </Tooltip>
                  <Tooltip label={translate("pages.chats.new")}>
                    <ActionIcon
                      variant="default"
                      size="lg"
                      aria-label={translate("pages.chats.new")}
                      onClick={startNew}
                    >
                      <IconPlus size={17} />
                    </ActionIcon>
                  </Tooltip>
                </ActionIcon.Group>
              </div>
            </header>
          )}
        />
      </div>
      <aside
        className={classes.aside}
        aria-label={translate("pages.chats.history")}
      >
        {newButton}
        <div className={classes.asideTitle}>
          {translate("pages.chats.history")}
        </div>
        {historyList}
      </aside>
      <Drawer
        opened={historyOpen}
        onClose={history.close}
        position="right"
        size="sm"
        title={translate("pages.chats.history")}
      >
        {historyList}
      </Drawer>
    </div>
  );
}
