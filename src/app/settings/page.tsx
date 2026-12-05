import { Stack, Text, Title } from "@mantine/core";
import { useTranslations } from "use-intl";
import { z } from "zod";
import {
  KeyboardShortcutList,
  KeyboardShortcutSwitch,
} from "@/app/_components/keyboard-shortcuts";
import { actionFailure } from "@/app/_helpers/action-result";
import { pageTitle } from "@/app/_helpers/page-title";
import { readPreferences } from "@/app/_helpers/preferences";
import { chosenTheme, themeCookie } from "@/app/_helpers/themes/cookie";
import { findTheme, themes } from "@/app/_helpers/themes/definitions";
import { PageContainer } from "@/components/page-container";
import { PageHeader } from "@/components/page-header";
import { getTranslations } from "@/i18n/translate";
import { ClipBookmarklet } from "./_components/clip-bookmarklet";
import { ReadingPreferences } from "./_components/reading-preferences";
import { ThemePicker } from "./_components/theme-picker";
import type { Route } from "./+types/page";

const formSchema = z.object({
  theme: z.enum(themes.map((theme) => theme.name)),
});

export function meta() {
  return [{ title: pageTitle(getTranslations()("pages.settings.title")) }];
}

export async function loader({ request }: Route.LoaderArgs) {
  const [theme, preferences] = await Promise.all([
    chosenTheme(request),
    readPreferences(request),
  ]);
  return { chosen: theme.name, preferences };
}

export async function action({ request }: Route.ActionArgs) {
  const parsed = formSchema.safeParse(
    Object.fromEntries(await request.formData()),
  );
  if (!parsed.success) {
    return actionFailure(getTranslations()("validation.invalid"));
  }
  // The page is drawn again in the new theme, which the root reads from the
  // cookie.
  return new Response(null, {
    status: 204,
    headers: {
      "Set-Cookie": await themeCookie(request, findTheme(parsed.data.theme)),
    },
  });
}

export default function SettingsPage({ loaderData }: Route.ComponentProps) {
  const translate = useTranslations();
  return (
    <PageContainer>
      <PageHeader title={translate("pages.settings.title")} />
      <Stack gap="md">
        <div>
          <Title order={2} size="h4">
            {translate("pages.settings.theme")}
          </Title>
          <Text size="sm" c="dimmed">
            {translate("pages.settings.themeDescription")}
          </Text>
        </div>
        <ThemePicker themes={themes} chosen={loaderData.chosen} />
      </Stack>
      <Stack gap="md" mt="xl">
        <Title order={2} size="h4">
          {translate("pages.settings.reading")}
        </Title>
        <ReadingPreferences preferences={loaderData.preferences} />
      </Stack>
      <Stack gap="md" mt="xl">
        <Title order={2} size="h4">
          {translate("pages.settings.clipping")}
        </Title>
        <ClipBookmarklet />
      </Stack>
      {/* Where there is a keyboard. */}
      <Stack gap="md" mt="xl" visibleFrom="md" maw={420}>
        <Title order={2} size="h4">
          {translate("keyboardShortcuts.title")}
        </Title>
        <KeyboardShortcutSwitch />
        <KeyboardShortcutList />
      </Stack>
    </PageContainer>
  );
}
