export const routes = {
  articles: {
    list: "/",
    favorites: "/favorites",
    readLater: "/read-later",
    detail: (id: string) => `/articles/${encodeURIComponent(id)}`,
    // Where articles are marked read apart from their own pages.
    reads: "/articles/reads",
  },
  preferences: "/preferences",
  settings: "/settings",
  folders: {
    // Where folders are made and put in order.
    manage: "/folders",
    detail: (id: string) => `/folders/${encodeURIComponent(id)}`,
  },
  feeds: {
    new: "/feeds/new",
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
