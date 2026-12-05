import { Button, Text } from "@mantine/core";
import { IconRefresh } from "@tabler/icons-react";
import { useFetcher } from "react-router";
import { useTranslations } from "use-intl";
import {
  interestLearnIntervalRange,
  recommendationBatchRange,
  recommendationIntervalRange,
  recommendationMinScoreRange,
  recommendationWindowRange,
  type Settings,
  settingInterestsLength,
} from "@/domain/settings";
import { SettingNumber, SettingSwitch, SettingText } from "./setting-fields";
import { SettingGroup, SettingRow } from "./setting-layout";

type Props = {
  settings: Pick<
    Settings,
    | "interests"
    | "learnedInterests"
    | "learnInterests"
    | "recommendArticles"
    | "interestLearnIntervalDays"
    | "recommendationWindowDays"
    | "recommendationBatchSize"
    | "recommendationIntervalMinutes"
    | "recommendationMinScore"
  >;
  // Whether there is a model to ask.
  available: boolean;
};

// What the reader is interested in, in their words and as the app made it
// out, and what the app does with it.
export function InterestsPanel({ settings, available }: Props) {
  const translate = useTranslations("pages.settings.interests");
  const following = useFetcher<{ ok: boolean }>();
  return (
    <>
      <SettingGroup
        title={translate("title")}
        description={translate(available ? "description" : "unavailable")}
      >
        <SettingRow
          stacked
          label={translate("written")}
          description={translate("writtenDescription")}
        >
          <SettingText
            name="interests"
            label={translate("written")}
            placeholder={translate("writtenPlaceholder")}
            value={settings.interests}
            maxLength={settingInterestsLength.max}
            minRows={4}
          />
        </SettingRow>
        <SettingRow
          stacked
          label={translate("learned")}
          description={translate("learnedDescription")}
        >
          <SettingText
            name="learnedInterests"
            label={translate("learned")}
            placeholder={translate("learnedPlaceholder")}
            value={settings.learnedInterests}
            maxLength={settingInterestsLength.max}
            minRows={4}
          />
        </SettingRow>
        <SettingRow
          label={translate("followNow")}
          description={translate("followNowDescription")}
        >
          <Button
            variant="default"
            size="xs"
            leftSection={<IconRefresh size={15} />}
            disabled={!available}
            loading={following.state !== "idle"}
            onClick={() =>
              void following.submit(
                { intent: "followInterests" },
                { method: "post" },
              )
            }
          >
            {translate("follow")}
          </Button>
        </SettingRow>
      </SettingGroup>

      <SettingGroup title={translate("learning")}>
        <SettingRow
          label={translate("learn")}
          description={translate("learnDescription")}
        >
          <SettingSwitch
            name="learnInterests"
            label={translate("learn")}
            checked={settings.learnInterests}
          />
        </SettingRow>
        <SettingRow label={translate("learnInterval")}>
          <SettingNumber
            name="interestLearnIntervalDays"
            label={translate("learnInterval")}
            value={settings.interestLearnIntervalDays}
            range={interestLearnIntervalRange}
            suffix={translate("days")}
          />
        </SettingRow>
      </SettingGroup>

      <SettingGroup title={translate("recommending")}>
        <SettingRow
          label={translate("recommend")}
          description={translate("recommendDescription")}
        >
          <SettingSwitch
            name="recommendArticles"
            label={translate("recommend")}
            checked={settings.recommendArticles}
          />
        </SettingRow>
        <SettingRow
          label={translate("minScore")}
          description={translate("minScoreDescription")}
        >
          <SettingNumber
            name="recommendationMinScore"
            label={translate("minScore")}
            value={settings.recommendationMinScore}
            range={recommendationMinScoreRange}
          />
        </SettingRow>
        <SettingRow
          label={translate("window")}
          description={translate("windowDescription")}
        >
          <SettingNumber
            name="recommendationWindowDays"
            label={translate("window")}
            value={settings.recommendationWindowDays}
            range={recommendationWindowRange}
            suffix={translate("days")}
          />
        </SettingRow>
        <SettingRow
          label={translate("interval")}
          description={translate("intervalDescription", {
            ...recommendationIntervalRange,
          })}
        >
          <SettingNumber
            name="recommendationIntervalMinutes"
            label={translate("interval")}
            value={settings.recommendationIntervalMinutes}
            range={recommendationIntervalRange}
            suffix={translate("minutes")}
          />
        </SettingRow>
        <SettingRow
          label={translate("batch")}
          description={translate("batchDescription")}
        >
          <SettingNumber
            name="recommendationBatchSize"
            label={translate("batch")}
            value={settings.recommendationBatchSize}
            range={recommendationBatchRange}
            suffix={translate("articles")}
          />
        </SettingRow>
      </SettingGroup>
      {!available && (
        <Text size="sm" c="dimmed" mt="md">
          {translate("unavailable")}
        </Text>
      )}
    </>
  );
}
