import { z } from "zod";
import { actionFailure } from "@/app/_helpers/action-result";
import { preferencesCookie, readPreferences } from "@/app/_helpers/preferences";
import { getTranslations } from "@/i18n/translate";
import type { Route } from "./+types/route";

const flag = z.enum(["true", "false"]).transform((value) => value === "true");

// Any of the preferences: those left out stay as they are.
const formSchema = z.object({
  unreadOnly: flag.optional(),
  readOnScroll: flag.optional(),
});

export async function action({ request }: Route.ActionArgs) {
  const parsed = formSchema.safeParse(
    Object.fromEntries(await request.formData()),
  );
  if (!parsed.success) {
    return actionFailure(getTranslations()("validation.invalid"));
  }
  const current = await readPreferences(request);
  const preferences = {
    unreadOnly: parsed.data.unreadOnly ?? current.unreadOnly,
    readOnScroll: parsed.data.readOnScroll ?? current.readOnScroll,
  };
  return new Response(null, {
    status: 204,
    headers: { "Set-Cookie": await preferencesCookie(request, preferences) },
  });
}
