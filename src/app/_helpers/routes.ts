// Names, in an article's address, the conversation open beside it.
export const articleChatParam = "chat";

export const routes = {
  articles: {
    list: "/",
    favorites: "/favorites",
    readLater: "/read-later",
    recommended: "/recommended",
    detail: (id: string) => `/articles/${encodeURIComponent(id)}`,
    // The article with a conversation about it open beside it.
    chat: (id: string, chatId: string) =>
      `/articles/${encodeURIComponent(id)}?${articleChatParam}=${encodeURIComponent(chatId)}`,
    // Where passages of an article are marked and noted on.
    highlights: (id: string) =>
      `/articles/${encodeURIComponent(id)}/highlights`,
    // Where articles are marked read apart from their own pages.
    reads: "/articles/reads",
  },
  clips: {
    list: "/clips",
    new: () => "/clips/new",
  },
  chats: {
    list: "/chats",
    detail: (id: string) => `/chats/${encodeURIComponent(id)}`,
    // Where what is said in a conversation is sent, to be answered.
    messages: (id: string) => `/chats/${encodeURIComponent(id)}/messages`,
  },
  preferences: "/preferences",
  settings: "/settings",
  usage: "/usage",
  search: "/search",
  highlights: {
    list: "/highlights",
    // The highlights as a Markdown file.
    export: "/highlights/export",
  },
  digests: "/digests",
  folders: {
    // Where folders are made and put in order.
    manage: "/folders",
    detail: (id: string) => `/folders/${encodeURIComponent(id)}`,
  },
  feeds: {
    // Every feed with how it has fared of late.
    manage: "/feeds",
    new: "/feeds/new",
    // The feeds as a list other readers take, to download and to send.
    opml: "/feeds/opml",
    // Where every feed is asked to be fetched now.
    refresh: "/feeds/refresh",
    detail: (id: string) => `/feeds/${encodeURIComponent(id)}`,
  },
};

// Where the page of a list after the cursor is loaded from: the list's own
// address, which for the index page has to be named as such.
export function nextPageHref(path: string, cursor: string): string {
  const query = new URLSearchParams({ cursor });
  return path === "/" ? `/?index&${query}` : `${path}?${query}`;
}

export function cursorOf(request: Request): string | null {
  return new URL(request.url).searchParams.get("cursor");
}
