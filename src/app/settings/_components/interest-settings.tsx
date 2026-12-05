import { Button, Group, Stack, Switch, Text, Textarea } from "@mantine/core";
import { IconCheck, IconRefresh } from "@tabler/icons-react";
import { useState } from "react";
import { useFetcher } from "react-router";
import { useTranslations } from "use-intl";
import {
  interestLearnIntervalRange,
  recommendationBatchRange,
  recommendationMinScoreRange,
  recommendationWindowRange,
  type Settings,
  settingInterestsLength,
} from "@/domain/settings";
import { NumberSetting } from "./number-setting";

type InterestSettings = Pick<
  Settings,
  "interests" | "learnedInterests" | "learnInterests" | "recommendArticles"
>;

type Props = {
  settings: InterestSettings;
  // Kept each on its own, as its field is left.
  numbers: Pick<
    Settings,
    | "interestLearnIntervalDays"
    | "recommendationWindowDays"
    | "recommendationBatchSize"
    | "recommendationMinScore"
  >;
  // Whether there is a model to ask.
  available: boolean;
};

// What the reader is interested in, in their words and as the app made it
// out, and what the app does with it.
export function InterestSettingsForm({ settings, numbers, available }: Props) {
  const translate = useTranslations("pages.settings.interests");
  const translateAction = useTranslations("actions");
  const saving = useFetcher<{ ok: boolean }>();
  const following = useFetcher<{ ok: boolean }>();
  const [draft, setDraft] = useState(settings);
  const set = <Key extends keyof InterestSettings>(
    key: Key,
    value: InterestSettings[Key],
  ) => setDraft((current) => ({ ...current, [key]: value }));
  const changed = JSON.stringify(draft) !== JSON.stringify(settings);
  return (
    <Stack gap="lg" maw={640}>
      <Textarea
        label={translate("written")}
        description={translate("writtenDescription")}
        placeholder={translate("writtenPlaceholder")}
        autosize
        minRows={4}
        maxRows={14}
        maxLength={settingInterestsLength.max}
        value={draft.interests}
        onChange={(event) => set("interests", event.currentTarget.value)}
      />
      <Textarea
        label={translate("learned")}
        description={translate("learnedDescription")}
        placeholder={translate("learnedPlaceholder")}
        autosize
        minRows={4}
        maxRows={14}
        maxLength={settingInterestsLength.max}
        value={draft.learnedInterests}
        onChange={(event) => set("learnedInterests", event.currentTarget.value)}
      />
      <Switch
        label={translate("learn")}
        description={translate("learnDescription")}
        checked={draft.learnInterests}
        onChange={(event) => set("learnInterests", event.currentTarget.checked)}
      />
      <Switch
        label={translate("recommend")}
        description={translate("recommendDescription")}
        checked={draft.recommendArticles}
        onChange={(event) =>
          set("recommendArticles", event.currentTarget.checked)
        }
      />
      <Group gap="lg" align="flex-end">
        <NumberSetting
          name="interestLearnIntervalDays"
          value={numbers.interestLearnIntervalDays}
          range={interestLearnIntervalRange}
          label={translate("learnInterval")}
          suffix={translate("days")}
        />
        <NumberSetting
          name="recommendationWindowDays"
          value={numbers.recommendationWindowDays}
          range={recommendationWindowRange}
          label={translate("window")}
          description={translate("windowDescription")}
          suffix={translate("days")}
        />
        <NumberSetting
          name="recommendationBatchSize"
          value={numbers.recommendationBatchSize}
          range={recommendationBatchRange}
          label={translate("batch")}
          description={translate("batchDescription")}
          suffix={translate("articles")}
        />
        <NumberSetting
          name="recommendationMinScore"
          value={numbers.recommendationMinScore}
          range={recommendationMinScoreRange}
          label={translate("minScore")}
          description={translate("minScoreDescription")}
        />
      </Group>
      {!available && (
        <Text size="sm" c="dimmed">
          {translate("unavailable")}
        </Text>
      )}
      <Group justify="space-between">
        <Button
          variant="default"
          leftSection={<IconRefresh size={16} />}
          disabled={!available || changed}
          loading={following.state !== "idle"}
          onClick={() =>
            void following.submit(
              { intent: "followInterests" },
              { method: "post" },
            )
          }
        >
          {translate("followNow")}
        </Button>
        <Button
          leftSection={
            !changed && saving.data?.ok === true ? (
              <IconCheck size={16} />
            ) : undefined
          }
          disabled={!changed}
          loading={saving.state !== "idle"}
          onClick={() =>
            void saving.submit(
              { intent: "settings", settings: JSON.stringify(draft) },
              { method: "post" },
            )
          }
        >
          {translateAction("save")}
        </Button>
      </Group>
    </Stack>
  );
}
