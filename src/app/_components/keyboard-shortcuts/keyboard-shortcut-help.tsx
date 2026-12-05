import { Modal, Stack } from "@mantine/core";
import { useDisclosure, useHotkeys } from "@mantine/hooks";
import { useTranslations } from "use-intl";
import { KeyboardShortcutList } from "./keyboard-shortcut-list";
import { KeyboardShortcutSwitch } from "./keyboard-shortcut-switch";

// Shows what the keys do when ? is pressed, anywhere in the app, whether or
// not they are in use: it is also where they are turned on.
export function KeyboardShortcutHelp() {
  const translate = useTranslations("keyboardShortcuts");
  const [opened, { toggle, close }] = useDisclosure();
  useHotkeys([["shift+?", toggle]]);
  return (
    <Modal opened={opened} onClose={close} title={translate("title")}>
      <Stack gap="lg">
        <KeyboardShortcutSwitch />
        <KeyboardShortcutList />
      </Stack>
    </Modal>
  );
}
