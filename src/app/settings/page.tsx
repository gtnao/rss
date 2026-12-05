import { Stack, Tabs, Text, Title } from "@mantine/core";
import {
  IconKeyboard,
  IconPalette,
  IconPaperclip,
  IconRss,
  IconSparkles,
  IconThumbUp,
} from "@tabler/icons-react";
import type { ReactNode } from "react";
import { useSearchParams } from "react-router";
import { useTranslations } from "use-intl";
import { z } from "zod";
import {
  KeyboardShortcutList,
  KeyboardShortcutSwitch,
} from "@/app/_components/keyboard-shortcuts";
import { actionFailure } from "@/app/_helpers/action-result";
import { chosenFont, fontCookie } from "@/app/_helpers/fonts/cookie";
import { findFont, fonts } from "@/app/_helpers/fonts/definitions";
import { pageTitle } from "@/app/_helpers/page-title";
import { readPreferences } from "@/app/_helpers/preferences";
import { chosenTheme, themeCookie } from "@/app/_helpers/themes/cookie";
import { findTheme, themes } from "@/app/_helpers/themes/definitions";
import { PageContainer } from "@/components/page-container";
import { PageHeader } from "@/components/page-header";
import { getAiProviders } from "@/di/ai-providers";
import { getModelSource } from "@/di/model-source";
import { automationDay, settingsSchema } from "@/domain/settings";
import { currentPlace, getTranslations } from "@/i18n/translate";
import { getPrisma } from "@/prisma/client";
import { readAutomationUsage, readSettings } from "@/queries/setting";
import { updateSettings } from "@/usecases/setting/update";
import { followInterests } from "@/worker/interests";
import { AiSettingsForm } from "./_components/ai-settings";
import { ChatToolSettings } from "./_components/chat-tool-settings";
import { ClipBookmarklet } from "./_components/clip-bookmarklet";
import { FeedSettings } from "./_components/feed-settings";
import { FontPicker } from "./_components/font-picker";
import { InterestSettingsForm } from "./_components/interest-settings";
import { ListSettings } from "./_components/list-settings";
import { LocaleSettings } from "./_components/locale-settings";
import { ReadingPreferences } from "./_components/reading-preferences";
import { ThemePicker } from "./_components/theme-picker";
import type { Route } from "./+types/page";

// What the settings are sorted under, in the order shown.
const categories = [
  "appearance",
  "reading",
  "feeds",
  "ai",
  "interests",
  "clipping",
] as const;
type Category = (typeof categories)[number];
// Names, in the address, the category shown.
const categoryParam = "category";

function categoryOf(value: string | null): Category {
  return categories.find((category) => category === value) ?? categories[0];
}

const formSchema = z.discriminatedUnion("intent", [
  z.object({
    intent: z.literal("theme"),
    theme: z.enum(themes.map((theme) => theme.name)),
  }),
  z.object({
    intent: z.literal("font"),
    font: z.enum(fonts.map((font) => font.name)),
  }),
  z.object({ intent: z.literal("followInterests") }),
  z.object({
    intent: z.literal("settings"),
    // Some of the settings, as JSON. Only what is named is changed.
    settings: z.string(),
  }),
]);

export function meta() {
  return [{ title: pageTitle(getTranslations()("pages.settings.title")) }];
}

export async function loader({ request }: Route.LoaderArgs) {
  const db = getPrisma();
  const category = categoryOf(
    new URL(request.url).searchParams.get(categoryParam),
  );
  const [theme, font, preferences, settings, usedToday, providers] =
    await Promise.all([
      chosenTheme(request),
      chosenFont(request),
      readPreferences(request),
      readSettings(db),
      readAutomationUsage(db, {
        day: automationDay(new Date(), currentPlace().timeZone),
      }),
      // The providers are asked for their models only where they are
      // shown.
      Promise.all(
        getAiProviders().map(async (name) => ({
          name,
          models:
            category === "ai"
              ? ((await getModelSource(name)?.list()) ?? [])
              : [],
        })),
      ),
    ]);
  return {
    chosen: theme.name,
    chosenFont: font.name,
    preferences,
    settings,
    usedToday,
    providers,
  };
}

export async function action({ request }: Route.ActionArgs) {
  const invalid = () => actionFailure(getTranslations()("validation.invalid"));
  const parsed = formSchema.safeParse(
    Object.fromEntries(await request.formData()),
  );
  if (!parsed.success) {
    return invalid();
  }
  if (parsed.data.intent === "theme") {
    // The page is drawn again in the new theme, which the root reads from
    // the cookie.
    return new Response(null, {
      status: 204,
      headers: {
        "Set-Cookie": await themeCookie(request, findTheme(parsed.data.theme)),
      },
    });
  }
  if (parsed.data.intent === "font") {
    return new Response(null, {
      status: 204,
      headers: {
        "Set-Cookie": await fontCookie(request, findFont(parsed.data.font)),
      },
    });
  }
  if (parsed.data.intent === "followInterests") {
    // At once, not when it is next due.
    await followInterests({ force: true });
    return { ok: true as const };
  }
  let given: unknown;
  try {
    given = JSON.parse(parsed.data.settings);
  } catch {
    return invalid();
  }
  if (typeof given !== "object" || given == null) {
    return invalid();
  }
  // Each as the app would read it back: one that does not fit is kept as
  // what the app comes with.
  const all = settingsSchema.parse(given);
  const named = Object.fromEntries(
    Object.entries(all).filter(([key]) => key in given),
  );
  await updateSettings({ input: { settings: named } });
  return { ok: true as const };
}

export default function SettingsPage({ loaderData }: Route.ComponentProps) {
  const translate = useTranslations();
  const [searchParams, setSearchParams] = useSearchParams();
  const category = categoryOf(searchParams.get(categoryParam));
  const { settings } = loaderData;
  const icons: Record<Category, ReactNode> = {
    appearance: <IconPalette size={16} />,
    reading: <IconKeyboard size={16} />,
    feeds: <IconRss size={16} />,
    ai: <IconSparkles size={16} />,
    interests: <IconThumbUp size={16} />,
    clipping: <IconPaperclip size={16} />,
  };
  return (
    <PageContainer>
      <PageHeader title={translate("pages.settings.title")} />
      <Tabs
        value={category}
        onChange={(value) =>
          setSearchParams(
            { [categoryParam]: categoryOf(value) },
            { replace: true, preventScrollReset: true },
          )
        }
        keepMounted={false}
      >
        <Tabs.List mb="xl">
          {categories.map((name) => (
            <Tabs.Tab key={name} value={name} leftSection={icons[name]}>
              {translate(`pages.settings.categories.${name}`)}
            </Tabs.Tab>
          ))}
        </Tabs.List>

        <Tabs.Panel value="appearance">
          <Stack gap="xl">
            <Section title={translate("pages.settings.locale.title")}>
              <LocaleSettings settings={settings} />
            </Section>
            <Section
              title={translate("pages.settings.theme")}
              description={translate("pages.settings.themeDescription")}
            >
              <ThemePicker themes={themes} chosen={loaderData.chosen} />
            </Section>
            <Section
              title={translate("pages.settings.font")}
              description={translate("pages.settings.fontDescription")}
            >
              <FontPicker fonts={fonts} chosen={loaderData.chosenFont} />
            </Section>
          </Stack>
        </Tabs.Panel>

        <Tabs.Panel value="reading">
          <Stack gap="xl">
            <Section title={translate("pages.settings.reading")}>
              <ReadingPreferences preferences={loaderData.preferences} />
            </Section>
            <Section
              title={translate("pages.settings.list.title")}
              description={translate("pages.settings.list.description")}
            >
              <ListSettings settings={settings} />
            </Section>
            <Section title={translate("keyboardShortcuts.title")}>
              <Stack gap="md" maw={420}>
                <KeyboardShortcutSwitch />
                <KeyboardShortcutList />
              </Stack>
            </Section>
          </Stack>
        </Tabs.Panel>

        <Tabs.Panel value="feeds">
          <Section title={translate("pages.settings.feeds.title")}>
            <FeedSettings settings={settings} />
          </Section>
        </Tabs.Panel>

        <Tabs.Panel value="interests">
          <Section
            title={translate("pages.settings.interests.title")}
            description={translate("pages.settings.interests.description")}
          >
            <InterestSettingsForm
              // What the app made out anew is shown in place of the draft.
              key={settings.learnedInterests}
              settings={{
                interests: settings.interests,
                learnedInterests: settings.learnedInterests,
                learnInterests: settings.learnInterests,
                recommendArticles: settings.recommendArticles,
              }}
              numbers={settings}
              available={loaderData.providers.length > 0}
            />
          </Section>
        </Tabs.Panel>

        <Tabs.Panel value="ai">
          <Stack gap="xl">
            <Section
              title={translate("pages.settings.ai.title")}
              description={translate("pages.settings.ai.description")}
            >
              <AiSettingsForm
                settings={settings}
                providers={loaderData.providers}
                usedToday={loaderData.usedToday}
              />
            </Section>
            <Section
              title={translate("pages.settings.chatTools.title")}
              description={translate("pages.settings.chatTools.description")}
            >
              <ChatToolSettings settings={settings.chatTools} />
            </Section>
          </Stack>
        </Tabs.Panel>

        <Tabs.Panel value="clipping">
          <Section title={translate("pages.settings.clipping")}>
            <ClipBookmarklet />
          </Section>
        </Tabs.Panel>
      </Tabs>
    </PageContainer>
  );
}

function Section(props: {
  title: string;
  description?: string;
  children: ReactNode;
}) {
  return (
    <Stack gap="md">
      <div>
        <Title order={2} size="h4">
          {props.title}
        </Title>
        {props.description != null && (
          <Text size="sm" c="dimmed">
            {props.description}
          </Text>
        )}
      </div>
      {props.children}
    </Stack>
  );
}
