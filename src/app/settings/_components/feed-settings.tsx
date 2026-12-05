import { Stack, Switch, Text } from "@mantine/core";
import { useFetcher } from "react-router";
import { useTranslations } from "use-intl";
import { useTranslationLanguageName } from "@/app/_helpers/use-content-language";
import {
  feedFetchIntervalRange,
  feedItemLimitRange,
  type Settings,
} from "@/domain/settings";
import { NumberSetting } from "./number-setting";

type Props = {
  settings: Pick<
    Settings,
    | "feedItemLimit"
    | "feedFetchIntervalMinutes"
    | "newFeedAutoTranslate"
    | "newFeedAutoSummarize"
  >;
};

// How feeds are fetched, and what a new one is set to.
export function FeedSettings({ settings }: Props) {
  const translate = useTranslations("pages.settings.feeds");
  const language = useTranslationLanguageName();
  const fetcher = useFetcher();
  const save = (changed: Partial<Settings>) =>
    void fetcher.submit(
      { intent: "settings", settings: JSON.stringify(changed) },
      { method: "post" },
    );
  return (
    <Stack gap="lg">
      <NumberSetting
        name="feedFetchIntervalMinutes"
        value={settings.feedFetchIntervalMinutes}
        range={feedFetchIntervalRange}
        label={translate("fetchInterval")}
        description={translate("fetchIntervalDescription")}
        suffix={translate("minutes")}
      />
      <NumberSetting
        name="feedItemLimit"
        value={settings.feedItemLimit}
        range={feedItemLimitRange}
        label={translate("itemLimit")}
        description={translate("itemLimitDescription")}
      />
      <Stack gap="xs">
        <div>
          <Text size="sm" fw={500}>
            {translate("newFeed")}
          </Text>
          <Text size="xs" c="dimmed">
            {translate("newFeedDescription")}
          </Text>
        </div>
        <Switch
          label={translate("newFeedAutoTranslate", { language })}
          defaultChecked={settings.newFeedAutoTranslate}
          onChange={(event) =>
            save({ newFeedAutoTranslate: event.currentTarget.checked })
          }
        />
        <Switch
          label={translate("newFeedAutoSummarize")}
          defaultChecked={settings.newFeedAutoSummarize}
          onChange={(event) =>
            save({ newFeedAutoSummarize: event.currentTarget.checked })
          }
        />
      </Stack>
    </Stack>
  );
}
