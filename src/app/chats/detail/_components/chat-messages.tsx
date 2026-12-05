import { Loader } from "@mantine/core";
import {
  IconBookmark,
  IconFileText,
  IconPaperclip,
  IconPlus,
  IconRss,
  IconSearch,
  IconWorldSearch,
} from "@tabler/icons-react";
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
              if (lookup == null) {
                return null;
              }
              const LookupIcon = lookupIcons[lookup.tool];
              return (
                <div key={key} className={classes.lookup}>
                  <LookupIcon size={13} />
                  <span>
                    {translate(
                      `pages.chats.detail.lookups.${lookup.tool}.${lookup.detail === "" ? "plain" : "detailed"}`,
                      { detail: lookup.detail },
                    )}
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

type LookupTool = keyof typeof lookupIcons;

type Lookup = {
  tool: LookupTool;
  // What it was about: the words searched for, the title of what was read
  // or acted on. Empty when there is nothing to name.
  detail: string;
  done: boolean;
};

const lookupIcons = {
  searchArticles: IconSearch,
  getArticle: IconFileText,
  webSearch: IconWorldSearch,
  listFeeds: IconRss,
  addFeed: IconPlus,
  clipArticle: IconPaperclip,
  markArticle: IconBookmark,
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

// What the assistant looked up or did, from the part of its message that
// records the use of a tool.
function lookupOf(part: UIMessage["parts"][number]): Lookup | null {
  if (!part.type.startsWith("tool-")) {
    return null;
  }
  const record = part as {
    state?: string;
    input?: { query?: unknown; url?: unknown };
    output?: {
      title?: unknown;
      action?: { query?: unknown; queries?: unknown };
      added?: { title?: unknown } | null;
      marked?: { title?: unknown };
    };
  };
  const done = record.state === "output-available";
  const text = (value: unknown) => (typeof value === "string" ? value : "");
  switch (part.type) {
    case "tool-web_search": {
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
    case "tool-searchArticles":
      return {
        tool: "searchArticles",
        detail: text(record.input?.query).trim(),
        done,
      };
    case "tool-getArticle":
      return { tool: "getArticle", detail: text(record.output?.title), done };
    case "tool-listFeeds":
      return { tool: "listFeeds", detail: "", done };
    case "tool-addFeed":
      // By its title once it is followed, by its address until then.
      return {
        tool: "addFeed",
        detail: text(record.output?.added?.title) || text(record.input?.url),
        done,
      };
    case "tool-clipArticle":
      return { tool: "clipArticle", detail: text(record.input?.url), done };
    case "tool-markArticle":
      return {
        tool: "markArticle",
        detail: text(record.output?.marked?.title),
        done,
      };
    default:
      return null;
  }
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
