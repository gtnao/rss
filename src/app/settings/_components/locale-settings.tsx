import { Select, Stack } from "@mantine/core";
import { useFetcher } from "react-router";
import { useTranslations } from "use-intl";
import { languageName } from "@/app/_helpers/use-content-language";
import { appLanguages } from "@/domain/language";
import type { Settings } from "@/domain/settings";

type Props = { settings: Pick<Settings, "language" | "timeZone"> };

// The language the app speaks and the zone it tells time in.
export function LocaleSettings({ settings }: Props) {
  const translate = useTranslations("pages.settings.locale");
  const fetcher = useFetcher();
  const save = (changed: Partial<Settings>) =>
    void fetcher.submit(
      { intent: "settings", settings: JSON.stringify(changed) },
      { method: "post" },
    );
  return (
    <Stack gap="md">
      <Select
        label={translate("language")}
        description={translate("languageDescription")}
        allowDeselect={false}
        w={260}
        defaultValue={settings.language}
        // Each language by its own name, readable whatever the app speaks.
        data={appLanguages.map((each) => ({
          value: each,
          label: languageName(each, each),
        }))}
        onChange={(value) => {
          const language = appLanguages.find((each) => each === value);
          if (language != null) {
            save({ language });
          }
        }}
      />
      <Select
        label={translate("timeZone")}
        description={translate("timeZoneDescription")}
        allowDeselect={false}
        searchable
        w={260}
        defaultValue={settings.timeZone}
        data={[
          ...new Set([
            settings.timeZone,
            ...Intl.supportedValuesOf("timeZone"),
          ]),
        ]}
        onChange={(value) => {
          if (value != null) {
            save({ timeZone: value });
          }
        }}
      />
    </Stack>
  );
}
