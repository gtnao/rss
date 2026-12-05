import { createCookie } from "react-router";
import { findTheme, type ThemeDefinition } from "./definitions";

// Kept in a cookie, not in the browser's storage, so that the server draws
// the page in the chosen theme from its first byte.
const cookie = createCookie("theme", {
  path: "/",
  sameSite: "lax",
  httpOnly: true,
  maxAge: 60 * 60 * 24 * 400,
});

export async function chosenTheme(request: Request): Promise<ThemeDefinition> {
  const name: unknown = await cookie.parse(request.headers.get("cookie"));
  return findTheme(typeof name === "string" ? name : null);
}

export function themeCookie(request: Request, theme: ThemeDefinition) {
  return cookie.serialize(theme.name, {
    secure: new URL(request.url).protocol === "https:",
  });
}
