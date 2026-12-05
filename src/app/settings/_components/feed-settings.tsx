import { NumberInput, Stack, Switch, Text } from "@mantine/core";
import { useFetcher } from "react-router";
import { useTranslations } from "use-intl";
import { feedItemLimitRange, type Settings } from "@/domain/settings";

type Props = {
  settings: Pick<
    Settings,
    "feedItemLimit" | "newFeedAutoTranslate" | "newFeedAutoSummarize"
  >;
};

// How feeds are fetched, and what a new one is set to.
export function FeedSettings({ settings }: Props) {
  const translate = useTranslations("pages.settings.feeds");
  const fetcher = useFetcher();
  const save = (changed: Partial<Settings>) =>
    void fetcher.submit(
      { intent: "settings", settings: JSON.stringify(changed) },
      { method: "post" },
    );
  return (
    <Stack gap="lg">
      <NumberInput
        label={translate("itemLimit")}
        description={translate("itemLimitDescription")}
        min={feedItemLimitRange.min}
        max={feedItemLimitRange.max}
        allowDecimal={false}
        defaultValue={settings.feedItemLimit}
        // Kept once the field is left, with a number that is allowed.
        onBlur={(event) => {
          const value = Number(event.currentTarget.value);
          if (
            Number.isInteger(value) &&
            value >= feedItemLimitRange.min &&
            value <= feedItemLimitRange.max &&
            value !== settings.feedItemLimit
          ) {
            save({ feedItemLimit: value });
          }
        }}
        w={200}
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
          label={translate("newFeedAutoTranslate")}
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
