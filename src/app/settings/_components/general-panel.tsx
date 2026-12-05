import { useTranslations } from "use-intl";
import type { FontDefinition } from "@/app/_helpers/fonts/definitions";
import type { ThemeDefinition } from "@/app/_helpers/themes/definitions";
import { languageName } from "@/app/_helpers/use-content-language";
import { appLanguages } from "@/domain/language";
import type { Settings } from "@/domain/settings";
import { FontPicker } from "./font-picker";
import { SettingSelect } from "./setting-fields";
import { SettingGroup, SettingRow } from "./setting-layout";
import { ThemePicker } from "./theme-picker";

type Props = {
  settings: Pick<Settings, "language" | "timeZone">;
  themes: ThemeDefinition[];
  theme: string;
  fonts: FontDefinition[];
  font: string;
};

// The language the app speaks, the zone it tells time in, and how it looks.
export function GeneralPanel(props: Props) {
  const translate = useTranslations("pages.settings");
  const { settings } = props;
  return (
    <>
      <SettingGroup title={translate("locale.title")}>
        <SettingRow
          label={translate("locale.language")}
          description={translate("locale.languageDescription")}
        >
          <SettingSelect
            name="language"
            label={translate("locale.language")}
            value={settings.language}
            // Each language by its own name, readable whatever the app
            // speaks.
            data={appLanguages.map((each) => ({
              value: each,
              label: languageName(each, each),
            }))}
          />
        </SettingRow>
        <SettingRow
          label={translate("locale.timeZone")}
          description={translate("locale.timeZoneDescription")}
        >
          <SettingSelect
            name="timeZone"
            label={translate("locale.timeZone")}
            value={settings.timeZone}
            searchable
            data={[
              ...new Set([
                settings.timeZone,
                ...Intl.supportedValuesOf("timeZone"),
              ]),
            ].map((zone) => ({ value: zone, label: zone }))}
          />
        </SettingRow>
      </SettingGroup>
      <SettingGroup
        title={translate("theme")}
        description={translate("themeDescription")}
      >
        <SettingRow stacked>
          <ThemePicker themes={props.themes} chosen={props.theme} />
        </SettingRow>
      </SettingGroup>
      <SettingGroup
        title={translate("font")}
        description={translate("fontDescription")}
      >
        <SettingRow stacked>
          <FontPicker fonts={props.fonts} chosen={props.font} />
        </SettingRow>
      </SettingGroup>
    </>
  );
}
