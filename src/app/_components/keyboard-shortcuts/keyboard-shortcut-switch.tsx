import { Switch } from "@mantine/core";
import { useFetcher } from "react-router";
import { useTranslations } from "use-intl";
import { routes } from "@/app/_helpers/routes";
import { useKeyboardShortcutsEnabled } from "@/app/_helpers/use-app-hotkeys";

// Turns the keys on and off.
export function KeyboardShortcutSwitch() {
  const translate = useTranslations("keyboardShortcuts");
  const fetcher = useFetcher();
  const enabled = useKeyboardShortcutsEnabled();
  // Shown as chosen from the click, before the server has answered.
  const pending = fetcher.formData?.get("keyboardShortcuts");
  return (
    <Switch
      checked={pending == null ? enabled : pending === "true"}
      onChange={(event) =>
        void fetcher.submit(
          { keyboardShortcuts: String(event.currentTarget.checked) },
          { method: "post", action: routes.preferences },
        )
      }
      label={translate("enable")}
      description={translate("enableDescription")}
    />
  );
}
