import { Loader } from "@mantine/core";
import { IconFileText, IconSearch, IconWorldSearch } from "@tabler/icons-react";
import type { UIMessage } from "ai";
import { useTranslations } from "use-intl";
import { Markdown } from "@/components/markdown";
import classes from "./chat-messages.module.css";

type Props = {
  messages: UIMessage[];
  // Whether a reply is being asked for or is arriving.
  busy: boolean;
};

export function ChatMessages({ messages, busy }: Props) {
  const waiting = busy && !showsProgress(messages.at(-1));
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
                  ) : lookup.tool === "webSearch" ? (
                    <IconWorldSearch size={13} />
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
                      : lookup.tool === "webSearch"
                        ? lookup.detail === ""
                          ? translate("pages.chats.detail.lookups.web")
                          : translate("pages.chats.detail.lookups.webSearch", {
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
            <Sources parts={message.parts} />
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
  tool: "searchArticles" | "getArticle" | "webSearch";
  // What was searched for, or the title of what was read.
  detail: string;
  done: boolean;
};

// Whether the end of the conversation itself shows that the reply is under
// way: text being written, or something being looked up. While it does not
// (before the reply starts, between its steps, while the model thinks), the
// reader is shown that it is awaited.
function showsProgress(last: UIMessage | undefined): boolean {
  const part = last?.role === "assistant" ? last.parts.at(-1) : undefined;
  if (part == null) {
    return false;
  }
  if (part.type === "text") {
    return part.text !== "";
  }
  const lookup = lookupOf(part);
  return lookup != null && !lookup.done;
}

// What the assistant looked up, from the part of its message that records
// the use of a tool.
function lookupOf(part: UIMessage["parts"][number]): Lookup | null {
  if (
    part.type !== "tool-searchArticles" &&
    part.type !== "tool-getArticle" &&
    part.type !== "tool-web_search"
  ) {
    return null;
  }
  const record = part as {
    state?: string;
    input?: { query?: unknown; articleId?: unknown };
    output?: {
      title?: unknown;
      action?: { query?: unknown; queries?: unknown };
    };
  };
  const done = record.state === "output-available";
  if (part.type === "tool-web_search") {
    // What was searched for is told with the result. Opening a page found
    // is a step of the same search, and is not listed on its own.
    const action = record.output?.action;
    const queries = Array.isArray(action?.queries)
      ? action.queries.filter((query) => typeof query === "string")
      : typeof action?.query === "string"
        ? [action.query]
        : [];
    return done && queries.length === 0
      ? null
      : { tool: "webSearch", detail: queries.join(" / "), done };
  }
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

// The pages a reply drew on from the web, each once, after what it says.
function Sources({ parts }: { parts: UIMessage["parts"] }) {
  const translate = useTranslations("pages.chats.detail");
  const sources = new Map<string, string>();
  for (const part of parts) {
    if (part.type === "source-url" && !sources.has(part.url)) {
      sources.set(part.url, part.title ?? hostOf(part.url));
    }
  }
  if (sources.size === 0) {
    return null;
  }
  return (
    <div className={classes.sources}>
      <span className={classes.sourcesLabel}>{translate("sources")}</span>
      <ol>
        {[...sources].map(([url, title]) => (
          <li key={url}>
            <a href={url} target="_blank" rel="noopener noreferrer">
              {title}
            </a>
            {title !== hostOf(url) && <span>{hostOf(url)}</span>}
          </li>
        ))}
      </ol>
    </div>
  );
}

function hostOf(url: string): string {
  return URL.parse(url)?.hostname.replace(/^www\./, "") ?? url;
}
