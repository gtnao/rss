import {
  index,
  layout,
  type RouteConfig,
  route,
} from "@react-router/dev/routes";

export default [
  layout("layout.tsx", [
    index("articles/page.tsx"),
    route("favorites", "articles/favorites/page.tsx"),
    route("read-later", "articles/read-later/page.tsx"),
    route("recommended", "articles/recommended/page.tsx"),
    route("articles/reads", "articles/reads/route.ts"),
    route("preferences", "preferences/route.ts"),
    route("articles/:articleId", "articles/detail/page.tsx"),
    route("articles/:articleId/highlights", "articles/highlights/route.ts"),
    route("settings", "settings/page.tsx"),
    route("usage", "usage/page.tsx"),
    route("search", "search/page.tsx"),
    route("digests", "digests/page.tsx"),
    route("clips", "clips/page.tsx"),
    route("clips/new", "clips/new/page.tsx"),
    route("chats/:chatId?", "chats/page.tsx"),
    route("chats/:chatId/messages", "chats/messages/route.ts"),
    route("folders", "folders/route.ts"),
    route("folders/:folderId", "folders/detail/page.tsx"),
    route("feeds", "feeds/page.tsx"),
    route("feeds/opml", "feeds/opml/route.ts"),
    route("feeds/refresh", "feeds/refresh/route.ts"),
    route("feeds/new", "feeds/new/page.tsx"),
    route("feeds/:feedId", "feeds/detail/page.tsx"),
  ]),
] satisfies RouteConfig;
