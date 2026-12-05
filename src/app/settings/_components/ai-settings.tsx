import {
  Alert,
  Button,
  Group,
  NumberInput,
  Select,
  Stack,
  Text,
  Textarea,
} from "@mantine/core";
import { IconAlertCircle, IconCheck } from "@tabler/icons-react";
import { useState } from "react";
import { useFetcher } from "react-router";
import { useLocale, useTranslations } from "use-intl";
import { languageName } from "@/app/_helpers/use-content-language";
import { type AiProvider, resolveAiModel } from "@/domain/ai-model";
import { contentLanguages } from "@/domain/language";
import {
  dailyAutomationLimit,
  type Settings,
  settingInstructionsLength,
} from "@/domain/settings";
import { translationEngines } from "@/domain/translation";

type AiSettings = Pick<
  Settings,
  | "chatModel"
  | "summaryModel"
  | "translationEngine"
  | "translationModel"
  | "translationLanguage"
  | "summaryLanguage"
  | "chatInstructions"
  | "summaryInstructions"
  | "dailyAutoTranslations"
  | "dailyAutoSummaries"
>;

type Props = {
  settings: AiSettings;
  // The providers this copy of the app has a key for, with the models each
  // offers (none when they could not be asked for).
  providers: { name: AiProvider; models: string[] }[];
  // How many articles had each done to them unasked today.
  usedToday: { translate: number; summarize: number };
};

const providerLabels: Record<AiProvider, string> = {
  openai: "OpenAI",
  anthropic: "Anthropic",
};

// Which models are asked, how the reader wants to be answered, and how much
// is done unasked in a day.
export function AiSettingsForm({ settings, providers, usedToday }: Props) {
  const translate = useTranslations("pages.settings.ai");
  const translateAction = useTranslations("actions");
  const locale = useLocale();
  const fetcher = useFetcher<{ ok: boolean }>();
  const [draft, setDraft] = useState(settings);
  const set = <Key extends keyof AiSettings>(
    key: Key,
    value: AiSettings[Key],
  ) => setDraft((current) => ({ ...current, [key]: value }));
  const changed = JSON.stringify(draft) !== JSON.stringify(settings);

  if (providers.length === 0) {
    return (
      <Alert
        color="yellow"
        variant="light"
        icon={<IconAlertCircle size={18} />}
      >
        {translate("noProvider")}
      </Alert>
    );
  }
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
      : [{ group: translate("chosenBefore"), items: [chosen] }]),
  ];
  const modelField = (
    key: "chatModel" | "summaryModel" | "translationModel",
  ) => (
    <Select
      label={translate(key)}
      description={translate(`${key}Description`)}
      placeholder={translate("modelAutomatic", {
        model:
          resolveAiModel(
            null,
            providers.map((provider) => provider.name),
          )?.name ?? "",
      })}
      data={modelsFor(draft[key])}
      value={draft[key]}
      onChange={(value) => set(key, value)}
      searchable
      clearable
      maw={420}
    />
  );
  const languageField = (key: "translationLanguage" | "summaryLanguage") => (
    <Select
      label={translate(key)}
      description={
        key === "translationLanguage"
          ? translate("translationLanguageDescription")
          : undefined
      }
      placeholder={translate("contentLanguageAutomatic", {
        language: languageName(locale, locale),
      })}
      data={contentLanguages.map((language) => ({
        value: language,
        label: languageName(language, locale),
      }))}
      value={draft[key]}
      onChange={(value) =>
        set(key, contentLanguages.find((each) => each === value) ?? null)
      }
      clearable
      maw={420}
    />
  );
  const limitField = (
    key: "dailyAutoTranslations" | "dailyAutoSummaries",
    used: number,
  ) => (
    <NumberInput
      label={translate(key)}
      description={translate("usedToday", { used })}
      min={0}
      max={dailyAutomationLimit.max}
      allowDecimal={false}
      value={draft[key]}
      onChange={(value) => set(key, typeof value === "number" ? value : 0)}
      w={200}
    />
  );
  return (
    <Stack gap="lg">
      <Text size="sm" c="dimmed">
        {translate("providers", {
          names: providers
            .map((provider) => providerLabels[provider.name])
            .join(", "),
        })}
      </Text>
      {modelField("chatModel")}
      <Textarea
        label={translate("chatInstructions")}
        description={translate("chatInstructionsDescription")}
        autosize
        minRows={2}
        maxRows={8}
        maxLength={settingInstructionsLength.max}
        value={draft.chatInstructions}
        onChange={(event) => set("chatInstructions", event.currentTarget.value)}
      />
      {modelField("summaryModel")}
      {languageField("summaryLanguage")}
      <Textarea
        label={translate("summaryInstructions")}
        description={translate("summaryInstructionsDescription")}
        autosize
        minRows={2}
        maxRows={8}
        maxLength={settingInstructionsLength.max}
        value={draft.summaryInstructions}
        onChange={(event) =>
          set("summaryInstructions", event.currentTarget.value)
        }
      />
      <Select
        label={translate("translationEngine")}
        description={translate("translationEngineDescription")}
        allowDeselect={false}
        data={translationEngines.map((engine) => ({
          value: engine,
          label: translate(`translationEngines.${engine}`),
        }))}
        value={draft.translationEngine}
        onChange={(value) =>
          set(
            "translationEngine",
            translationEngines.find((engine) => engine === value) ?? "google",
          )
        }
        maw={420}
      />
      {draft.translationEngine === "ai" && modelField("translationModel")}
      {languageField("translationLanguage")}
      <div>
        <Text fw={600} size="sm">
          {translate("automation")}
        </Text>
        <Text size="sm" c="dimmed" mb="sm">
          {translate("automationDescription")}
        </Text>
        <Group align="flex-start">
          {limitField("dailyAutoTranslations", usedToday.translate)}
          {limitField("dailyAutoSummaries", usedToday.summarize)}
        </Group>
      </div>
      <Group>
        <Button
          disabled={!changed}
          loading={fetcher.state !== "idle"}
          onClick={() =>
            void fetcher.submit(
              { intent: "settings", settings: JSON.stringify(draft) },
              { method: "post" },
            )
          }
        >
          {translateAction("save")}
        </Button>
        {!changed && fetcher.data?.ok && fetcher.state === "idle" && (
          <Text size="sm" c="dimmed" component="span">
            <IconCheck size={14} style={{ verticalAlign: "-2px" }} />{" "}
            {translate("saved")}
          </Text>
        )}
      </Group>
    </Stack>
  );
}
