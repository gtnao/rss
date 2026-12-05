import { Modal } from "@mantine/core";
import { useDisclosure, useHotkeys } from "@mantine/hooks";
import { useTranslations } from "use-intl";
import { KeyboardShortcutList } from "./keyboard-shortcut-list";

// Shows what the keys do when ? is pressed, anywhere in the app.
export function KeyboardShortcutHelp() {
  const translate = useTranslations("keyboardShortcuts");
  const [opened, { toggle, close }] = useDisclosure();
  useHotkeys([["shift+?", toggle]]);
  return (
    <Modal opened={opened} onClose={close} title={translate("title")}>
      <KeyboardShortcutList />
    </Modal>
  );
}
