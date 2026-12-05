export const routes = {
  articles: {
    list: "/",
    detail: (id: string) => `/articles/${encodeURIComponent(id)}`,
  },
  settings: "/settings",
  feeds: {
    new: "/feeds/new",
    detail: (id: string) => `/feeds/${encodeURIComponent(id)}`,
  },
};
