import { Loader } from "@mantine/core";
import { IconFileText, IconSearch } from "@tabler/icons-react";
import type { UIMessage } from "ai";
import { useTranslations } from "use-intl";
import { Markdown } from "@/components/markdown";
import classes from "./chat-messages.module.css";

type Props = {
  messages: UIMessage[];
  // What was said has been sent and no reply has begun.
  waiting: boolean;
};

export function ChatMessages({ messages, waiting }: Props) {
  const translate = useTranslations();
  const codeCopyLabels = {
    copy: translate("actions.copy"),
    copied: translate("actions.copied"),
  };
  return (
    <div className={classes.messages}>
      {messages.map((message) =>
        message.role === "user" ? (
          <div key={message.id} className={classes.said}>
            {message.parts.map((part) =>
              part.type === "text" ? part.text : "",
            )}
          </div>
        ) : (
          <div key={message.id} className={classes.reply}>
            {message.parts.map((part, index) => {
              // Parts have no ids, and only ever grow at the end.
              const key = `${message.id}:${index}`;
              if (part.type === "text") {
                return (
                  <Markdown key={key} codeCopyLabels={codeCopyLabels}>
                    {part.text}
                  </Markdown>
                );
              }
              const lookup = lookupOf(part);
              return lookup == null ? null : (
                <div key={key} className={classes.lookup}>
                  {lookup.tool === "searchArticles" ? (
                    <IconSearch size={13} />
                  ) : (
                    <IconFileText size={13} />
                  )}
                  <span>
                    {lookup.tool === "searchArticles"
                      ? lookup.detail === ""
                        ? translate("pages.chats.detail.lookups.latest")
                        : translate("pages.chats.detail.lookups.search", {
                            query: lookup.detail,
                          })
                      : translate("pages.chats.detail.lookups.read", {
                          title: lookup.detail,
                        })}
                  </span>
                  {!lookup.done && <Loader size={11} />}
                </div>
              );
            })}
          </div>
        ),
      )}
      {waiting && (
        <div className={classes.reply}>
          <Loader size="xs" type="dots" />
        </div>
      )}
    </div>
  );
}

type Lookup = {
  tool: "searchArticles" | "getArticle";
  // What was searched for, or the title of what was read.
  detail: string;
  done: boolean;
};

// What the assistant looked up, from the part of its message that records
// the use of a tool.
function lookupOf(part: UIMessage["parts"][number]): Lookup | null {
  if (part.type !== "tool-searchArticles" && part.type !== "tool-getArticle") {
    return null;
  }
  const record = part as {
    state?: string;
    input?: { query?: unknown; articleId?: unknown };
    output?: { title?: unknown };
  };
  const done = record.state === "output-available";
  if (part.type === "tool-searchArticles") {
    const query = record.input?.query;
    return {
      tool: "searchArticles",
      detail: typeof query === "string" ? query.trim() : "",
      done,
    };
  }
  const title = record.output?.title;
  return {
    tool: "getArticle",
    detail: typeof title === "string" ? title : "",
    done,
  };
}
