export const routes = {
  articles: "/",
  feeds: {
    new: "/feeds/new",
    detail: (id: string) => `/feeds/${encodeURIComponent(id)}`,
  },
};
