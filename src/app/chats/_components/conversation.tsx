import { useChat } from "@ai-sdk/react";
import { ActionIcon, Alert, Text, Textarea } from "@mantine/core";
import {
  IconAlertCircle,
  IconArrowUp,
  IconPlayerStopFilled,
} from "@tabler/icons-react";
import { DefaultChatTransport, type UIMessage } from "ai";
import { type ReactNode, useEffect, useMemo, useRef, useState } from "react";
import { useRevalidator } from "react-router";
import { useTranslations } from "use-intl";
import { routes } from "@/app/_helpers/routes";
import { PageContainer } from "@/components/page-container";
import { chatMessageLength, chatTitle } from "@/domain/chat";
import { toolDecisionPart } from "@/domain/chat-tool";
import { ChatMessages, type ToolDecision } from "./chat-messages";
import classes from "./conversation.module.css";

type Props = {
  chat: { id: string; title: string | null };
  // What it is about: the reader's articles at large, or one article.
  about: "general" | "article";
  // What was said so far.
  messages: UIMessage[];
  // page: the conversation is the page, which scrolls. panel: it fills a
  // box beside something else, and scrolls within it.
  variant: "page" | "panel";
  // What stands above the messages, given the conversation's title: as kept,
  // or as it will be once the first message is. On the page it scrolls away
  // with them; in a box it stays.
  header?: (title: string | null) => ReactNode;
  // Told when a reply is complete.
  onReply?: () => void;
};

// The parts of a reply that record a change made in the app.
const actingTools = new Set([
  "tool-addFeed",
  "tool-updateFeed",
  "tool-moveFeed",
  "tool-removeFeed",
  "tool-createFolder",
  "tool-renameFolder",
  "tool-deleteFolder",
  "tool-clipArticle",
  "tool-markArticle",
  "tool-markAllRead",
  "tool-summarizeArticle",
]);

// A conversation with the assistant: what was said, and where to say more.
// Mounted anew (by key) for another conversation.
export function Conversation(props: Props) {
  const { chat, about, variant } = props;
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
  const { messages, sendMessage, setMessages, status, stop, error } = useChat({
    id: chat.id,
    messages: props.messages,
    transport,
    // The assistant may have acted in the app: what the rest of the page
    // shows of it (the feeds, the counts) is read again.
    onFinish: ({ message }) => {
      if (message.parts.some((part) => actingTools.has(part.type))) {
        void revalidate();
      }
      props.onReply?.();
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

  // Answers whether a use of a tool that waits on the reader may go ahead:
  // shown as answered at once, and told to the assistant, which goes on.
  const decide = (decision: ToolDecision) => {
    if (busy) {
      return;
    }
    setMessages((current) =>
      current.map((message) =>
        message.id === decision.messageId
          ? {
              ...message,
              parts: message.parts.map((part) =>
                "toolCallId" in part && part.toolCallId === decision.toolCallId
                  ? ({
                      ...part,
                      output: {
                        approval: decision.allow ? "allowed" : "denied",
                      },
                    } as typeof part)
                  : part,
              ),
            }
          : message,
      ),
    );
    void sendMessage({
      parts: [{ type: toolDecisionPart, data: decision }],
    } as Parameters<typeof sendMessage>[0]);
  };

  // Follows the reply as it grows, unless the reader has scrolled away.
  const scroller = useRef<HTMLDivElement>(null);
  const end = useRef<HTMLDivElement>(null);
  const following = useRef(true);
  useEffect(() => {
    const box = variant === "panel" ? scroller.current : null;
    const track = () => {
      const page = document.documentElement;
      following.current =
        box == null
          ? page.scrollHeight - window.scrollY - window.innerHeight < 160
          : box.scrollHeight - box.scrollTop - box.clientHeight < 160;
    };
    const target = box ?? window;
    target.addEventListener("scroll", track, { passive: true });
    return () => target.removeEventListener("scroll", track);
  }, [variant]);
  // biome-ignore lint/correctness/useExhaustiveDependencies: messages is what tells that there is more to follow.
  useEffect(() => {
    if (!following.current) {
      return;
    }
    if (variant === "panel") {
      // Only the box: the page beside it stays where it is read.
      scroller.current?.scrollTo({ top: scroller.current.scrollHeight });
    } else {
      end.current?.scrollIntoView({ block: "end" });
    }
  }, [messages]);

  // Ready to be typed in where there is a keyboard at hand. On a touch
  // screen it would bring one up over what was opened to be read.
  const input = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    if (window.matchMedia("(pointer: fine)").matches) {
      input.current?.focus({ preventScroll: true });
    }
  }, []);

  // Named by how it began, as the server names it once that is said.
  const first = messages[0]?.parts.find((part) => part.type === "text");
  const title =
    chat.title ?? (first?.type === "text" ? chatTitle(first.text) : null);
  const body = (
    <>
      {variant === "page" && props.header?.(title)}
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
        <ChatMessages messages={messages} busy={busy} onDecide={decide} />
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
    </>
  );
  return (
    <div className={classes.conversation} data-variant={variant}>
      {/* Above what scrolls, in a box. */}
      {variant === "panel" && props.header?.(title)}
      <div ref={scroller} className={classes.scroller}>
        {variant === "page" ? (
          <PageContainer width="reading">{body}</PageContainer>
        ) : (
          <div className={classes.boxed}>{body}</div>
        )}
      </div>

      <div className={classes.composer}>
        <div className={classes.composerInner}>
          <Textarea
            ref={input}
            autosize
            minRows={1}
            maxRows={8}
            size="md"
            radius="lg"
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
