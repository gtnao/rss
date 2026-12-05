import { createCookie } from "react-router";
import { z } from "zod";

// How the reader likes the app to behave. Kept in a cookie, so that the
// server draws the page accordingly from the start.
const preferencesSchema = z.object({
  // Lists leave out the articles already read.
  unreadOnly: z.boolean().catch(false),
  // An article scrolled past in a list counts as read.
  readOnScroll: z.boolean().catch(false),
  // The folders shown without their feeds in the sidebar.
  collapsedFolderIds: z.array(z.string()).catch([]),
  // The app is worked from the keyboard.
  keyboardShortcuts: z.boolean().catch(false),
});

export type Preferences = z.infer<typeof preferencesSchema>;

const cookie = createCookie("preferences", {
  path: "/",
  sameSite: "lax",
  httpOnly: true,
  maxAge: 60 * 60 * 24 * 400,
});

export async function readPreferences(request: Request): Promise<Preferences> {
  const value: unknown = await cookie.parse(request.headers.get("cookie"));
  return preferencesSchema.parse(
    typeof value === "object" && value != null ? value : {},
  );
}

export function preferencesCookie(request: Request, preferences: Preferences) {
  return cookie.serialize(preferences, {
    secure: new URL(request.url).protocol === "https:",
  });
}
