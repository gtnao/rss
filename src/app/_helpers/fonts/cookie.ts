import { createCookie } from "react-router";
import { type FontDefinition, findFont } from "./definitions";

// Kept in a cookie, like the theme, so that the server writes the page in
// the chosen font from its first byte.
const cookie = createCookie("font", {
  path: "/",
  sameSite: "lax",
  httpOnly: true,
  maxAge: 60 * 60 * 24 * 400,
});

export async function chosenFont(request: Request): Promise<FontDefinition> {
  const name: unknown = await cookie.parse(request.headers.get("cookie"));
  return findFont(typeof name === "string" ? name : null);
}

export function fontCookie(request: Request, font: FontDefinition) {
  return cookie.serialize(font.name, {
    secure: new URL(request.url).protocol === "https:",
  });
}
