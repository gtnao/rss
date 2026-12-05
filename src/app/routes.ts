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
    route("articles/reads", "articles/reads/route.ts"),
    route("preferences", "preferences/route.ts"),
    route("articles/:articleId", "articles/detail/page.tsx"),
    route("settings", "settings/page.tsx"),
    route("folders", "folders/route.ts"),
    route("folders/:folderId", "folders/detail/page.tsx"),
    route("feeds/refresh", "feeds/refresh/route.ts"),
    route("feeds/new", "feeds/new/page.tsx"),
    route("feeds/:feedId", "feeds/detail/page.tsx"),
  ]),
] satisfies RouteConfig;
