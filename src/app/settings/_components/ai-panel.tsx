import { Alert, Badge, Code, SegmentedControl } from "@mantine/core";
import { IconAlertCircle } from "@tabler/icons-react";
import { useFetcher } from "react-router";
import { useLocale, useTranslations } from "use-intl";
import { languageName } from "@/app/_helpers/use-content-language";
import { type AiProvider, resolveAiModel } from "@/domain/ai-model";
import {
  type ChatToolPermission,
  chatToolChoices,
  chatToolNames,
} from "@/domain/chat-tool";
import { digestHourRange } from "@/domain/digest";
import { contentLanguages } from "@/domain/language";
import {
  chatMaxStepsRange,
  dailyAutomationLimit,
  type Settings,
  settingInstructionsLength,
} from "@/domain/settings";
import { translationEngines } from "@/domain/translation";
import { PriceSettings } from "./price-settings";
import {
  SettingNumber,
  SettingSelect,
  SettingSwitch,
  SettingText,
} from "./setting-fields";
import { SettingGroup, SettingRow } from "./setting-layout";

// The services the app asks, each by the key that lets it.
const services = [
  { name: "openai", label: "OpenAI", secret: "OPENAI_API_KEY" },
  { name: "anthropic", label: "Anthropic", secret: "ANTHROPIC_API_KEY" },
  {
    name: "googleTranslate",
    label: "Google Cloud Translation",
    secret: "GOOGLE_TRANSLATE_API_KEY",
  },
] as const;

const providerLabels: Record<AiProvider, string> = {
  openai: "OpenAI",
  anthropic: "Anthropic",
};

type Props = {
  settings: Settings;
  // Which services this copy of the app has a key for.
  available: Record<(typeof services)[number]["name"], boolean>;
  // The providers that can be asked, with the models each offers (none
  // when they could not be asked for).
  providers: { name: AiProvider; models: string[] }[];
  // How many articles had each done to them unasked today.
  usedToday: { translate: number; summarize: number };
};

// Which services can be asked, which models are, how the reader wants to be
// answered, how much is done unasked, and what it is taken to cost.
export function AiPanel({ settings, available, providers, usedToday }: Props) {
  const translate = useTranslations("pages.settings");
  const locale = useLocale();
  const automatic =
    resolveAiModel(
      null,
      providers.map((provider) => provider.name),
    ) ?? null;
  const modelsFor = (chosen: string | null) => [
    ...providers.map((provider) => ({
      group: providerLabels[provider.name],
      items: provider.models.map((model) => ({
        value: `${provider.name}:${model}`,
        label: model,
      })),
    })),
    // One chosen before that is not offered now is still shown as chosen.
    ...(chosen == null ||
    providers.some((provider) =>
      provider.models.some((model) => `${provider.name}:${model}` === chosen),
    )
      ? []
      : [{ group: translate("ai.chosenBefore"), items: [chosen] }]),
  ];
  const modelRow = (key: "chatModel" | "summaryModel" | "translationModel") => (
    <SettingRow
      label={translate(`ai.${key}`)}
      description={translate(`ai.${key}Description`)}
    >
      <SettingSelect
        name={key}
        label={translate(`ai.${key}`)}
        placeholder={translate("ai.modelAutomatic", {
          model: automatic?.name ?? "",
        })}
        data={modelsFor(settings[key])}
        value={settings[key]}
        searchable
        width={300}
      />
    </SettingRow>
  );
  const languageRow = (
    key: "translationLanguage" | "summaryLanguage",
    description?: string,
  ) => (
    <SettingRow label={translate(`ai.${key}`)} description={description}>
      <SettingSelect
        name={key}
        label={translate(`ai.${key}`)}
        placeholder={translate("ai.contentLanguageAutomatic", {
          language: languageName(locale, locale),
        })}
        data={contentLanguages.map((language) => ({
          value: language,
          label: languageName(language, locale),
        }))}
        value={settings[key]}
        width={300}
      />
    </SettingRow>
  );
  const limitRow = (
    key: "dailyAutoTranslations" | "dailyAutoSummaries",
    used: number,
  ) => (
    <SettingRow
      label={translate(`ai.${key}`)}
      description={translate("ai.dailyLimitDescription", { used })}
    >
      <SettingNumber
        name={key}
        label={translate(`ai.${key}`)}
        value={settings[key]}
        range={{ min: 0, max: dailyAutomationLimit.max }}
        suffix={translate("ai.perDay")}
      />
    </SettingRow>
  );
  const ai = providers.length > 0;
  // The models asked as things stand, whose prices are shown.
  const asked = [
    ...new Set(
      [settings.chatModel, settings.summaryModel, settings.translationModel]
        .map((chosen) =>
          resolveAiModel(
            chosen,
            providers.map((provider) => provider.name),
          ),
        )
        .flatMap((model) =>
          model == null ? [] : [`${model.provider}:${model.name}`],
        ),
    ),
  ];
  return (
    <>
      <SettingGroup
        title={translate("services.title")}
        description={translate("services.description")}
      >
        {services.map((service) => (
          <SettingRow
            key={service.name}
            label={service.label}
            description={
              <>
                {translate(`services.uses.${service.name}`)}{" "}
                <Code>{service.secret}</Code>
              </>
            }
          >
            <Badge
              variant="light"
              color={available[service.name] ? "green" : "gray"}
            >
              {translate(
                available[service.name] ? "services.on" : "services.off",
              )}
            </Badge>
          </SettingRow>
        ))}
      </SettingGroup>

      {!ai && (
        <Alert
          mt="lg"
          color="yellow"
          variant="light"
          icon={<IconAlertCircle size={18} />}
        >
          {translate("ai.noProvider")}
        </Alert>
      )}

      {ai && (
        <>
          <SettingGroup title={translate("ai.chat")}>
            {modelRow("chatModel")}
            <SettingRow
              label={translate("ai.chatMaxSteps")}
              description={translate("ai.chatMaxStepsDescription")}
            >
              <SettingNumber
                name="chatMaxSteps"
                label={translate("ai.chatMaxSteps")}
                value={settings.chatMaxSteps}
                range={chatMaxStepsRange}
              />
            </SettingRow>
            <SettingRow
              stacked
              label={translate("ai.chatInstructions")}
              description={translate("ai.chatInstructionsDescription")}
            >
              <SettingText
                name="chatInstructions"
                label={translate("ai.chatInstructions")}
                value={settings.chatInstructions}
                maxLength={settingInstructionsLength.max}
              />
            </SettingRow>
          </SettingGroup>

          <SettingGroup
            title={translate("chatTools.title")}
            description={translate("chatTools.description")}
          >
            <ChatToolRows settings={settings.chatTools} />
          </SettingGroup>

          <SettingGroup title={translate("ai.summary")}>
            {modelRow("summaryModel")}
            {languageRow("summaryLanguage")}
            <SettingRow
              stacked
              label={translate("ai.summaryInstructions")}
              description={translate("ai.summaryInstructionsDescription")}
            >
              <SettingText
                name="summaryInstructions"
                label={translate("ai.summaryInstructions")}
                value={settings.summaryInstructions}
                maxLength={settingInstructionsLength.max}
              />
            </SettingRow>
            {limitRow("dailyAutoSummaries", usedToday.summarize)}
          </SettingGroup>
        </>
      )}

      {(ai || available.googleTranslate) && (
        <SettingGroup title={translate("ai.translation")}>
          <SettingRow
            label={translate("ai.translationEngine")}
            description={translate("ai.translationEngineDescription")}
          >
            <SettingSelect
              name="translationEngine"
              label={translate("ai.translationEngine")}
              value={settings.translationEngine}
              data={translationEngines.map((engine) => ({
                value: engine,
                label: translate(`ai.translationEngines.${engine}`),
              }))}
              width={300}
            />
          </SettingRow>
          {ai && modelRow("translationModel")}
          {languageRow(
            "translationLanguage",
            translate("ai.translationLanguageDescription"),
          )}
          {limitRow("dailyAutoTranslations", usedToday.translate)}
        </SettingGroup>
      )}

      {ai && (
        <SettingGroup
          title={translate("digest.title")}
          description={translate("digest.description")}
        >
          <SettingRow
            label={translate("digest.enabled")}
            description={translate("digest.enabledDescription")}
          >
            <SettingSwitch
              name="digestEnabled"
              label={translate("digest.enabled")}
              checked={settings.digestEnabled}
            />
          </SettingRow>
          <SettingRow
            label={translate("digest.hour")}
            description={translate("digest.hourDescription")}
          >
            <SettingNumber
              name="digestHour"
              label={translate("digest.hour")}
              value={settings.digestHour}
              range={digestHourRange}
              suffix={translate("digest.oclock")}
            />
          </SettingRow>
        </SettingGroup>
      )}

      <SettingGroup
        title={translate("prices.title")}
        description={translate("prices.description")}
      >
        <PriceSettings
          models={[
            ...new Set([...asked, ...Object.keys(settings.modelPrices)]),
          ]}
          prices={settings.modelPrices}
          translationPrice={settings.translationPrice}
        />
      </SettingGroup>
    </>
  );
}

// What the assistant may use in a conversation: each tool at will, only
// when allowed each time, or not at all.
function ChatToolRows({ settings }: { settings: Settings["chatTools"] }) {
  const translate = useTranslations("pages.settings.chatTools");
  const fetcher = useFetcher();
  // As chosen from the click, before the server has answered.
  const pending = fetcher.formData?.get("settings");
  const shown: Settings["chatTools"] =
    typeof pending === "string"
      ? (JSON.parse(pending) as Pick<Settings, "chatTools">).chatTools
      : settings;
  return chatToolNames.map((name) => (
    <SettingRow
      key={name}
      label={translate(`tools.${name}.label`)}
      description={translate(`tools.${name}.description`)}
    >
      <SegmentedControl
        size="xs"
        aria-label={translate(`tools.${name}.label`)}
        value={shown[name]}
        data={chatToolChoices(name).map((choice) => ({
          value: choice,
          label: translate(`permissions.${choice}`),
        }))}
        onChange={(value) =>
          void fetcher.submit(
            {
              intent: "settings",
              settings: JSON.stringify({
                chatTools: { ...shown, [name]: value as ChatToolPermission },
              }),
            },
            { method: "post" },
          )
        }
      />
    </SettingRow>
  ));
}
