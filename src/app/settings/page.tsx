import { TableOfContents, Tabs } from "@mantine/core";
import {
  IconAdjustments,
  IconBook2,
  IconRss,
  IconSparkles,
  IconThumbUp,
} from "@tabler/icons-react";
import { type ReactNode, useEffect, useRef } from "react";
import { useSearchParams } from "react-router";
import { useTranslations } from "use-intl";
import { z } from "zod";
import { actionFailure } from "@/app/_helpers/action-result";
import { chosenFont, fontCookie } from "@/app/_helpers/fonts/cookie";
import { findFont, fonts } from "@/app/_helpers/fonts/definitions";
import { pageTitle } from "@/app/_helpers/page-title";
import { readPreferences } from "@/app/_helpers/preferences";
import { chosenTheme, themeCookie } from "@/app/_helpers/themes/cookie";
import { findTheme, themes } from "@/app/_helpers/themes/definitions";
import { PageContainer } from "@/components/page-container";
import { PageHeader } from "@/components/page-header";
import { aiProviderKey, getAiProviders } from "@/di/ai-providers";
import { getModelSource } from "@/di/model-source";
import { hasTranslationService } from "@/di/translator";
import { automationDay, settingsSchema } from "@/domain/settings";
import { currentPlace, getTranslations } from "@/i18n/translate";
import { getPrisma } from "@/prisma/client";
import { readAutomationUsage, readSettings } from "@/queries/setting";
import { updateSettings } from "@/usecases/setting/update";
import { followInterests } from "@/worker/interests";
import { AiPanel } from "./_components/ai-panel";
import { FeedsPanel } from "./_components/feeds-panel";
import { GeneralPanel } from "./_components/general-panel";
import { InterestsPanel } from "./_components/interests-panel";
import { ReadingPanel } from "./_components/reading-panel";
import type { Route } from "./+types/page";
import classes from "./page.module.css";

// What the settings are sorted under, in the order shown.
const categories = ["general", "reading", "feeds", "ai", "interests"] as const;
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
    // Which of the services the app asks it has a key for.
    services: {
      openai: aiProviderKey("openai") != null,
      anthropic: aiProviderKey("anthropic") != null,
      googleTranslate: hasTranslationService(),
    },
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
  const { settings, services } = loaderData;
  // The category shown is brought into view where the categories scroll.
  const tabs = useRef<HTMLDivElement>(null);
  // biome-ignore lint/correctness/useExhaustiveDependencies: the category is what moves.
  useEffect(() => {
    tabs.current
      ?.querySelector('[role="tab"][aria-selected="true"]')
      ?.scrollIntoView({ inline: "center", block: "nearest" });
  }, [category]);
  const ai = loaderData.providers.length > 0;
  const icons: Record<Category, ReactNode> = {
    general: <IconAdjustments size={16} />,
    reading: <IconBook2 size={16} />,
    feeds: <IconRss size={16} />,
    ai: <IconSparkles size={16} />,
    interests: <IconThumbUp size={16} />,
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
        classNames={{ list: classes.categories, tab: classes.category }}
      >
        <Tabs.List mb="xl" ref={tabs}>
          {categories.map((name) => (
            <Tabs.Tab key={name} value={name} leftSection={icons[name]}>
              {translate(`pages.settings.categories.${name}`)}
            </Tabs.Tab>
          ))}
        </Tabs.List>

        <div className={classes.layout}>
          <div className={classes.panels}>
            <Tabs.Panel value="general">
              <GeneralPanel
                settings={settings}
                themes={themes}
                theme={loaderData.chosen}
                fonts={fonts}
                font={loaderData.chosenFont}
              />
            </Tabs.Panel>
            <Tabs.Panel value="reading">
              <ReadingPanel
                preferences={loaderData.preferences}
                settings={settings}
              />
            </Tabs.Panel>
            <Tabs.Panel value="feeds">
              <FeedsPanel
                settings={settings}
                available={{ ai, stories: services.openai }}
              />
            </Tabs.Panel>
            <Tabs.Panel value="ai">
              <AiPanel
                settings={settings}
                available={services}
                providers={loaderData.providers}
                usedToday={loaderData.usedToday}
              />
            </Tabs.Panel>
            <Tabs.Panel value="interests">
              <InterestsPanel
                // What the app made out anew is shown in place of what was.
                key={settings.learnedInterests}
                settings={settings}
                available={ai}
              />
            </Tabs.Panel>
          </div>
          {/* The groups of the category shown, each a way to it. */}
          <TableOfContents
            // Found again when another category is shown.
            key={category}
            className={classes.groups}
            aria-label={translate("pages.settings.groups")}
            variant="light"
            size="sm"
            radius="sm"
            scrollSpyOptions={{ selector: "[data-setting-group]" }}
            getControlProps={({ data }) => ({
              onClick: () =>
                data.getNode().scrollIntoView({ behavior: "smooth" }),
              children: data.value,
            })}
          />
        </div>
      </Tabs>
    </PageContainer>
  );
}
