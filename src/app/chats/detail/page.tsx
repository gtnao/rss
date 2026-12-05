import { useChat } from "@ai-sdk/react";
import { ActionIcon, Alert, Text, Textarea, Title } from "@mantine/core";
import {
  IconAlertCircle,
  IconArrowUp,
  IconFileText,
  IconPlayerStopFilled,
} from "@tabler/icons-react";
import { DefaultChatTransport } from "ai";
import { useEffect, useMemo, useRef, useState } from "react";
import { data, Link, useRevalidator } from "react-router";
import { useTranslations } from "use-intl";
import { pageTitle } from "@/app/_helpers/page-title";
import { routes } from "@/app/_helpers/routes";
import { PageContainer } from "@/components/page-container";
import { chatMessageLength, chatTitle } from "@/domain/chat";
import { getTranslations } from "@/i18n/translate";
import { getPrisma } from "@/prisma/client";
import { findChat } from "@/queries/chat";
import { storedMessage } from "@/usecases/chat/respond";
import { ChatMessages } from "./_components/chat-messages";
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

// The parts of a reply that record a change made in the app.
const actingTools = new Set([
  "tool-addFeed",
  "tool-clipArticle",
  "tool-markArticle",
]);

export default function ChatPage({ loaderData }: Route.ComponentProps) {
  // A conversation starts over wherever another one is navigated to.
  return <Conversation key={loaderData.chat.id} {...loaderData} />;
}

function Conversation({
  chat,
  messages: kept,
}: Route.ComponentProps["loaderData"]) {
  const translate = useTranslations();
  const transport = useMemo(
    () =>
      new DefaultChatTransport({
        api: routes.chats.messages(chat.id),
        // Only what was just said: the server keeps the rest.
        prepareSendMessagesRequest: ({ messages }) => ({
          body: { message: messages.at(-1) },
        }),
      }),
    [chat.id],
  );
  const { revalidate } = useRevalidator();
  const { messages, sendMessage, status, stop, error } = useChat({
    id: chat.id,
    messages: kept,
    transport,
    // The assistant may have acted in the app: what the rest of the page
    // shows of it (the feeds, the counts) is read again.
    onFinish: ({ message }) => {
      if (message.parts.some((part) => actingTools.has(part.type))) {
        void revalidate();
      }
    },
  });
  const busy = status === "submitted" || status === "streaming";
  const [draft, setDraft] = useState("");
  const send = (text: string) => {
    const said = text.trim();
    if (said === "" || busy) {
      return;
    }
    setDraft("");
    void sendMessage({ text: said });
  };

  // Follows the reply as it grows, unless the reader has scrolled away.
  const end = useRef<HTMLDivElement>(null);
  const following = useRef(true);
  useEffect(() => {
    const track = () => {
      const page = document.documentElement;
      following.current =
        page.scrollHeight - window.scrollY - window.innerHeight < 160;
    };
    window.addEventListener("scroll", track, { passive: true });
    return () => window.removeEventListener("scroll", track);
  }, []);
  // biome-ignore lint/correctness/useExhaustiveDependencies: messages is what tells that there is more to follow.
  useEffect(() => {
    if (following.current) {
      end.current?.scrollIntoView({ block: "end" });
    }
  }, [messages]);

  const about = chat.article == null ? "general" : "article";
  // Named by how it began, as the server names it once that is said.
  const first = messages[0]?.parts.find((part) => part.type === "text");
  const title = chat.title ?? (first == null ? null : chatTitle(first.text));
  return (
    <div className={classes.page}>
      <PageContainer width="reading">
        <header className={classes.header}>
          <Title order={1} size="h3" style={{ overflowWrap: "anywhere" }}>
            {title ?? translate("pages.chats.untitled")}
          </Title>
          {chat.article != null && (
            <Link
              to={routes.articles.detail(chat.article.id)}
              className={classes.article}
            >
              <IconFileText size={14} />
              <Text span inherit truncate>
                {chat.article.title}
              </Text>
            </Link>
          )}
        </header>

        {messages.length === 0 ? (
          <div className={classes.start}>
            <Text c="dimmed" size="sm">
              {translate(`pages.chats.detail.${about}.lead`)}
            </Text>
            <div className={classes.suggestions}>
              {(["first", "second", "third"] as const).map((key) => {
                const text = translate(
                  `pages.chats.detail.${about}.suggestions.${key}`,
                );
                return (
                  <button
                    key={key}
                    type="button"
                    className={classes.suggestion}
                    onClick={() => send(text)}
                  >
                    {text}
                  </button>
                );
              })}
            </div>
          </div>
        ) : (
          <ChatMessages messages={messages} busy={busy} />
        )}
        {error != null && (
          <Alert
            color="red"
            variant="light"
            mt="lg"
            icon={<IconAlertCircle size={18} />}
          >
            {translate("errors.chatUnavailable")}
          </Alert>
        )}
        <div ref={end} className={classes.end} />
      </PageContainer>

      <div className={classes.composer}>
        <div className={classes.composerInner}>
          <Textarea
            autosize
            minRows={1}
            maxRows={8}
            size="md"
            radius="lg"
            data-autofocus
            aria-label={translate("pages.chats.detail.placeholder")}
            placeholder={translate("pages.chats.detail.placeholder")}
            maxLength={chatMessageLength.max}
            value={draft}
            onChange={(event) => setDraft(event.currentTarget.value)}
            onKeyDown={(event) => {
              // Enter sends, but not the Enter that settles what an input
              // method is composing.
              if (
                event.key === "Enter" &&
                !event.shiftKey &&
                !event.nativeEvent.isComposing
              ) {
                event.preventDefault();
                send(draft);
              }
            }}
            rightSectionWidth={44}
            rightSection={
              busy ? (
                <ActionIcon
                  radius="xl"
                  variant="default"
                  aria-label={translate("pages.chats.detail.stop")}
                  onClick={() => void stop()}
                >
                  <IconPlayerStopFilled size={14} />
                </ActionIcon>
              ) : (
                <ActionIcon
                  radius="xl"
                  aria-label={translate("pages.chats.detail.send")}
                  disabled={draft.trim() === ""}
                  onClick={() => send(draft)}
                >
                  <IconArrowUp size={16} />
                </ActionIcon>
              )
            }
          />
        </div>
      </div>
    </div>
  );
}
