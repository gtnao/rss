import { Switch } from "@mantine/core";
import { useFetcher } from "react-router";
import { useTranslations } from "use-intl";
import type { Preferences } from "@/app/_helpers/preferences";
import { routes } from "@/app/_helpers/routes";

type Props = { preferences: Preferences };

export function ReadingPreferences({ preferences }: Props) {
  const translate = useTranslations("pages.settings");
  const fetcher = useFetcher();
  // Shown as chosen from the click, before the server has answered.
  const pending = fetcher.formData?.get("readOnScroll");
  const readOnScroll =
    pending == null ? preferences.readOnScroll : pending === "true";
  return (
    <Switch
      checked={readOnScroll}
      onChange={(event) =>
        void fetcher.submit(
          { readOnScroll: String(event.currentTarget.checked) },
          { method: "post", action: routes.preferences },
        )
      }
      label={translate("readOnScroll")}
      description={translate("readOnScrollDescription")}
    />
  );
}
