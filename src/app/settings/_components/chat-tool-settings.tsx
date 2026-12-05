import { SegmentedControl, Stack, Text } from "@mantine/core";
import { useFetcher } from "react-router";
import { useTranslations } from "use-intl";
import {
  type ChatToolPermission,
  chatToolChoices,
  chatToolNames,
} from "@/domain/chat-tool";
import type { Settings } from "@/domain/settings";
import classes from "./chat-tool-settings.module.css";

type Props = { settings: Settings["chatTools"] };

// What the assistant may use in a conversation: each tool at will, only
// when allowed each time, or not at all.
export function ChatToolSettings({ settings }: Props) {
  const translate = useTranslations("pages.settings.chatTools");
  const fetcher = useFetcher();
  // As chosen from the click, before the server has answered.
  const pending = fetcher.formData?.get("settings");
  const shown: Settings["chatTools"] =
    typeof pending === "string"
      ? (JSON.parse(pending) as Pick<Settings, "chatTools">).chatTools
      : settings;
  return (
    <Stack gap={0}>
      {chatToolNames.map((name) => (
        <div key={name} className={classes.tool}>
          <div className={classes.what}>
            <Text size="sm" fw={600}>
              {translate(`tools.${name}.label`)}
            </Text>
            <Text size="xs" c="dimmed">
              {translate(`tools.${name}.description`)}
            </Text>
          </div>
          <SegmentedControl
            size="xs"
            aria-label={translate(`tools.${name}.label`)}
            value={shown[name]}
            data={chatToolChoices(name).map((choice) => ({
              value: choice,
              label: translate(`permissions.${choice}`),
            }))}
            onChange={(value) =>
              void fetcher.submit(
                {
                  intent: "settings",
                  settings: JSON.stringify({
                    chatTools: {
                      ...shown,
                      [name]: value as ChatToolPermission,
                    },
                  }),
                },
                { method: "post" },
              )
            }
          />
        </div>
      ))}
    </Stack>
  );
}
