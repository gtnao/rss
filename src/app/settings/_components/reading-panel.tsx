import { Switch } from "@mantine/core";
import { useFetcher } from "react-router";
import { useTranslations } from "use-intl";
import {
  KeyboardShortcutList,
  KeyboardShortcutSwitch,
} from "@/app/_components/keyboard-shortcuts";
import type { Preferences } from "@/app/_helpers/preferences";
import { routes } from "@/app/_helpers/routes";
import { listLayouts, listLinesRange, type Settings } from "@/domain/settings";
import { SettingNumber, SettingSelect, SettingSwitch } from "./setting-fields";
import { SettingGroup, SettingRow } from "./setting-layout";

type Props = {
  preferences: Preferences;
  settings: Pick<
    Settings,
    | "listLayout"
    | "listTranslatedTitles"
    | "listSummaries"
    | "listExcerptLines"
    | "listSummaryLines"
  >;
};

// How lists show articles, when an article counts as read, and the keys.
export function ReadingPanel({ preferences, settings }: Props) {
  const translate = useTranslations("pages.settings");
  const translateLayout = useTranslations("components.articleList.layouts");
  const reading = useFetcher();
  // Shown as chosen from the click, before the server has answered.
  const pending = reading.formData?.get("readOnScroll");
  return (
    <>
      <SettingGroup
        title={translate("list.title")}
        description={translate("list.description")}
      >
        <SettingRow
          label={translate("list.layout")}
          description={translate("list.layoutDescription")}
        >
          <SettingSelect
            name="listLayout"
            label={translate("list.layout")}
            value={settings.listLayout}
            data={listLayouts.map((each) => ({
              value: each,
              label: translateLayout(each),
            }))}
          />
        </SettingRow>
        <SettingRow
          label={translate("readOnScroll")}
          description={translate("readOnScrollDescription")}
        >
          <Switch
            aria-label={translate("readOnScroll")}
            checked={
              pending == null ? preferences.readOnScroll : pending === "true"
            }
            onChange={(event) =>
              void reading.submit(
                { readOnScroll: String(event.currentTarget.checked) },
                { method: "post", action: routes.preferences },
              )
            }
          />
        </SettingRow>
        <SettingRow
          label={translate("list.translatedTitles")}
          description={translate("list.translatedTitlesDescription")}
        >
          <SettingSwitch
            name="listTranslatedTitles"
            label={translate("list.translatedTitles")}
            checked={settings.listTranslatedTitles}
          />
        </SettingRow>
        <SettingRow
          label={translate("list.summaries")}
          description={translate("list.summariesDescription")}
        >
          <SettingSwitch
            name="listSummaries"
            label={translate("list.summaries")}
            checked={settings.listSummaries}
          />
        </SettingRow>
        <SettingRow label={translate("list.excerptLines")}>
          <SettingNumber
            name="listExcerptLines"
            label={translate("list.excerptLines")}
            value={settings.listExcerptLines}
            range={listLinesRange}
            suffix={translate("list.lines")}
          />
        </SettingRow>
        <SettingRow
          label={translate("list.summaryLines")}
          description={translate("list.summaryLinesDescription")}
        >
          <SettingNumber
            name="listSummaryLines"
            label={translate("list.summaryLines")}
            value={settings.listSummaryLines}
            range={listLinesRange}
            suffix={translate("list.lines")}
          />
        </SettingRow>
      </SettingGroup>
      <SettingGroup title={translate("keyboard.title")}>
        <SettingRow stacked>
          <KeyboardShortcutSwitch />
        </SettingRow>
        <SettingRow stacked>
          <KeyboardShortcutList />
        </SettingRow>
      </SettingGroup>
    </>
  );
}
