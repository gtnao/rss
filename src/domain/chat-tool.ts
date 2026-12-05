import { z } from "zod";

// What the assistant can turn to in a conversation. The web search is run by
// the model's provider; the rest by the app.
export const chatToolNames = [
  "searchArticles",
  "getArticle",
  "listFeeds",
  "listHighlights",
  "getDigest",
  "getPreferences",
  "webSearch",
  "summarizeArticle",
  "addFeed",
  "updateFeed",
  "moveFeed",
  "removeFeed",
  "createFolder",
  "renameFolder",
  "deleteFolder",
  "clipArticle",
  "markArticle",
  "markAllRead",
  "updatePreferences",
] as const;
export type ChatToolName = (typeof chatToolNames)[number];

// Whether the assistant may use a tool: at will, only once the reader has
// allowed that use of it, or not at all.
export const chatToolPermissions = ["allow", "ask", "off"] as const;
export type ChatToolPermission = (typeof chatToolPermissions)[number];

// The permissions a tool can be given. A search of the web is run where the
// app cannot stop it to ask.
export function chatToolChoices(
  name: ChatToolName,
): readonly ChatToolPermission[] {
  return name === "webSearch" ? ["allow", "off"] : chatToolPermissions;
}

// Until set: looking things up is free, changing things is asked about.
const defaults: Record<ChatToolName, ChatToolPermission> = {
  searchArticles: "allow",
  getArticle: "allow",
  listFeeds: "allow",
  listHighlights: "allow",
  getDigest: "allow",
  getPreferences: "allow",
  webSearch: "allow",
  summarizeArticle: "allow",
  addFeed: "ask",
  updateFeed: "ask",
  moveFeed: "ask",
  removeFeed: "ask",
  createFolder: "ask",
  renameFolder: "ask",
  deleteFolder: "ask",
  clipArticle: "ask",
  markArticle: "ask",
  markAllRead: "ask",
  updatePreferences: "ask",
};

const permission = (name: ChatToolName) =>
  z.enum(chatToolPermissions).catch(defaults[name]);

export const chatToolSettingsSchema = z
  .object({
    searchArticles: permission("searchArticles"),
    getArticle: permission("getArticle"),
    listFeeds: permission("listFeeds"),
    listHighlights: permission("listHighlights"),
    getDigest: permission("getDigest"),
    getPreferences: permission("getPreferences"),
    webSearch: z.enum(["allow", "off"]).catch("allow"),
    summarizeArticle: permission("summarizeArticle"),
    addFeed: permission("addFeed"),
    updateFeed: permission("updateFeed"),
    moveFeed: permission("moveFeed"),
    removeFeed: permission("removeFeed"),
    createFolder: permission("createFolder"),
    renameFolder: permission("renameFolder"),
    deleteFolder: permission("deleteFolder"),
    clipArticle: permission("clipArticle"),
    markArticle: permission("markArticle"),
    markAllRead: permission("markAllRead"),
    updatePreferences: permission("updatePreferences"),
  })
  .catch(defaults as never);

export function chatToolPermission(
  settings: Partial<Record<string, ChatToolPermission>>,
  name: string,
): ChatToolPermission {
  return settings[name] ?? "allow";
}

// What a tool answers in place of its result while its use waits on the
// reader, and once they have answered.
export type ToolApproval = { approval: "pending" | "allowed" | "denied" };

export function toolApprovalOf(
  output: unknown,
): ToolApproval["approval"] | null {
  const approval = (output as { approval?: unknown } | null | undefined)
    ?.approval;
  return approval === "pending" ||
    approval === "allowed" ||
    approval === "denied"
    ? approval
    : null;
}

// What the model is told when it turns to a tool that waits on the reader.
export const pendingApproval = {
  approval: "pending",
  note: "Not done. The reader is now shown buttons to allow or refuse this. Say in one sentence, in the reader's language, what you asked to do, and end your reply. Do not call this tool again until you are told it was allowed.",
} as const;

// What the model is told once the reader has answered. Allowed, it is to
// call the tool again with the same input, which then runs.
export function toolDecisionNote(decision: {
  toolName: string;
  input: unknown;
  allow: boolean;
}): string {
  const call = `${decision.toolName} with the input ${JSON.stringify(decision.input)}`;
  return decision.allow
    ? `(The reader allowed ${call}. Call it now with exactly that input, then go on.)`
    : `(The reader refused ${call}. Do not do it, and do not ask again unless they bring it up.)`;
}

// The same input, whatever order its fields were written in.
export function sameToolInput(one: unknown, other: unknown): boolean {
  return canonical(one) === canonical(other);
}

function canonical(value: unknown): string {
  return JSON.stringify(value, (_, each: unknown) =>
    each != null && typeof each === "object" && !Array.isArray(each)
      ? Object.fromEntries(
          Object.entries(each).sort(([one], [other]) =>
            one < other ? -1 : one > other ? 1 : 0,
          ),
        )
      : each,
  );
}

// The part of a message, as kept, by which the reader answered whether a
// tool may be used.
export const toolDecisionPart = "data-toolDecision";
