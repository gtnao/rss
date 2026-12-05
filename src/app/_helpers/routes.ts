export const routes = {
  articles: {
    list: "/",
    detail: (id: string) => `/articles/${encodeURIComponent(id)}`,
  },
  feeds: {
    new: "/feeds/new",
    detail: (id: string) => `/feeds/${encodeURIComponent(id)}`,
  },
};
