import { Stack, Switch } from "@mantine/core";
import { useFetcher } from "react-router";
import { useTranslations } from "use-intl";
import type { Settings } from "@/domain/settings";

type Props = {
  settings: Pick<Settings, "listTranslatedTitles" | "listSummaries">;
};

// What lists show of an article that was translated or summarized.
export function ListSettings({ settings }: Props) {
  const translate = useTranslations("pages.settings.list");
  const fetcher = useFetcher();
  const save = (changed: Partial<Settings>) =>
    void fetcher.submit(
      { intent: "settings", settings: JSON.stringify(changed) },
      { method: "post" },
    );
  return (
    <Stack gap="md">
      <Switch
        label={translate("translatedTitles")}
        description={translate("translatedTitlesDescription")}
        defaultChecked={settings.listTranslatedTitles}
        onChange={(event) =>
          save({ listTranslatedTitles: event.currentTarget.checked })
        }
      />
      <Switch
        label={translate("summaries")}
        description={translate("summariesDescription")}
        defaultChecked={settings.listSummaries}
        onChange={(event) =>
          save({ listSummaries: event.currentTarget.checked })
        }
      />
    </Stack>
  );
}
