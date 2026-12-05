import { Button, Loader } from "@mantine/core";
import {
  IconAdjustments,
  IconBookmark,
  IconChecks,
  IconFileText,
  IconFolderPlus,
  IconFolderSymlink,
  IconFolderX,
  IconHighlight,
  IconNews,
  IconPaperclip,
  IconPencil,
  IconPlus,
  IconRss,
  IconSearch,
  IconSettings,
  IconSettingsCog,
  IconSparkles,
  IconTrash,
  IconWorldSearch,
} from "@tabler/icons-react";
import type { UIMessage } from "ai";
import { useTranslations } from "use-intl";
import { Markdown } from "@/components/markdown";
import { toolApprovalOf, toolDecisionPart } from "@/domain/chat-tool";
import classes from "./chat-messages.module.css";

type Props = {
  messages: UIMessage[];
  // Whether a reply is being asked for or is arriving.
  busy: boolean;
  onDecide(decision: ToolDecision): void;
};

// The reader's answer to a use of a tool that waited on them.
export type ToolDecision = {
  messageId: string;
  toolCallId: string;
  allow: boolean;
};

export function ChatMessages({ messages, busy, onDecide }: Props) {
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
          <div
            key={message.id}
            className={classes.said}
            data-decision={decisionOf(message) != null || undefined}
          >
            {saidText(message, {
              allowed: translate("pages.chats.detail.approval.allowed"),
              refused: translate("pages.chats.detail.approval.refused"),
            })}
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
              const label = translate(
                `pages.chats.detail.lookups.${lookup.tool}.${lookup.detail === "" ? "plain" : "detailed"}`,
                { detail: lookup.detail },
              );
              if (lookup.approval === "allowed") {
                // Run when called for again, and shown there.
                return null;
              }
              if (lookup.approval === "pending") {
                const answer = (allow: boolean) =>
                  onDecide({
                    messageId: message.id,
                    toolCallId: lookup.toolCallId,
                    allow,
                  });
                return (
                  <div key={key} className={classes.approval}>
                    <div className={classes.approvalWhat}>
                      <LookupIcon size={15} />
                      <span>
                        {translate("pages.chats.detail.approval.ask", {
                          action:
                            lookup.marking == null
                              ? label
                              : translate(
                                  `pages.chats.detail.approval.marks.${lookup.marking.mark}.${lookup.marking.on ? "on" : "off"}`,
                                  { title: lookup.marking.title },
                                ),
                        })}
                        {lookup.changes !== "" && (
                          <code className={classes.approvalChanges}>
                            {lookup.changes}
                          </code>
                        )}
                      </span>
                    </div>
                    <div className={classes.approvalActions}>
                      <Button
                        size="compact-sm"
                        disabled={busy}
                        onClick={() => answer(true)}
                      >
                        {translate("pages.chats.detail.approval.allow")}
                      </Button>
                      <Button
                        size="compact-sm"
                        variant="default"
                        disabled={busy}
                        onClick={() => answer(false)}
                      >
                        {translate("pages.chats.detail.approval.deny")}
                      </Button>
                    </div>
                  </div>
                );
              }
              return (
                <div key={key} className={classes.lookup}>
                  <LookupIcon size={13} />
                  <span>
                    {lookup.approval === "denied"
                      ? translate("pages.chats.detail.approval.denied", {
                          action: label,
                        })
                      : label}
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
  toolCallId: string;
  // Where its use waits, or waited, on the reader.
  approval: ReturnType<typeof toolApprovalOf>;
  // What it was asked to set, for the tools that set several things: as
  // the model gave it, without what it left alone.
  changes: string;
  // The mark it was asked to change, on which article.
  marking: {
    mark: "favorite" | "readLater" | "read";
    on: boolean;
    title: string;
  } | null;
};

// What a tool that changes several things was asked to change.
function changesOf(type: string, input: unknown): string {
  if (
    type !== "tool-updateFeed" ||
    input == null ||
    typeof input !== "object"
  ) {
    return "";
  }
  return Object.entries(input)
    .filter(([key, value]) => key !== "feedId" && value != null)
    .map(([key, value]) => `${key}: ${JSON.stringify(value)}`)
    .join(", ");
}

// Whether the reader allowed a tool, when that is what the message says.
function decisionOf(message: UIMessage): boolean | null {
  const part = message.parts.find((each) => each.type === toolDecisionPart);
  const data = (part as { data?: { allow?: unknown } } | undefined)?.data;
  return part == null ? null : data?.allow === true;
}

// What the reader said, or how they answered about a tool.
function saidText(
  message: UIMessage,
  answers: { allowed: string; refused: string },
): string {
  const allowed = decisionOf(message);
  return allowed == null
    ? message.parts
        .map((part) => (part.type === "text" ? part.text : ""))
        .join("")
    : allowed
      ? answers.allowed
      : answers.refused;
}

const lookupIcons = {
  searchArticles: IconSearch,
  getArticle: IconFileText,
  webSearch: IconWorldSearch,
  listFeeds: IconRss,
  listHighlights: IconHighlight,
  getDigest: IconNews,
  getPreferences: IconSettings,
  updatePreferences: IconSettingsCog,
  addFeed: IconPlus,
  clipArticle: IconPaperclip,
  markArticle: IconBookmark,
  markAllRead: IconChecks,
  summarizeArticle: IconSparkles,
  updateFeed: IconAdjustments,
  moveFeed: IconFolderSymlink,
  removeFeed: IconTrash,
  createFolder: IconFolderPlus,
  renameFolder: IconPencil,
  deleteFolder: IconFolderX,
};

// The tools named by what they act on, as their answers tell it.
const subjectTools = new Set<string>([
  "markAllRead",
  "updatePreferences",
  "summarizeArticle",
  "updateFeed",
  "moveFeed",
  "removeFeed",
  "createFolder",
  "renameFolder",
  "deleteFolder",
]);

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
  const found = toolUseOf(part);
  if (found == null) {
    return null;
  }
  const { toolCallId, input, output } = part as {
    toolCallId?: string;
    input?: { mark?: unknown; on?: unknown };
    output?: { subject?: unknown };
  };
  const mark = (["favorite", "readLater", "read"] as const).find(
    (each) => each === input?.mark,
  );
  const subject = typeof output?.subject === "string" ? output.subject : "";
  return {
    ...found,
    detail: found.detail === "" ? subject : found.detail,
    changes: changesOf(part.type, input),
    toolCallId: toolCallId ?? "",
    approval: toolApprovalOf(output),
    marking:
      part.type === "tool-markArticle" && mark != null
        ? {
            mark,
            on: input?.on === true,
            title: typeof output?.subject === "string" ? output.subject : "",
          }
        : null,
  };
}

function toolUseOf(
  part: UIMessage["parts"][number],
): Pick<Lookup, "tool" | "detail" | "done"> | null {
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
    default: {
      const tool = part.type.slice("tool-".length);
      const subject = (record.output as { subject?: unknown } | undefined)
        ?.subject;
      return subjectTools.has(tool)
        ? { tool: tool as LookupTool, detail: text(subject), done }
        : null;
    }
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
