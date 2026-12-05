import { Kbd, Text } from "@mantine/core";
import { useTranslations } from "use-intl";
import classes from "./keyboard-shortcut-list.module.css";

// What the keys do, as told to the reader: by where they work, with the name
// each is described under in the messages. The keys themselves are set where
// they are listened for.
const groups = [
  {
    name: "list",
    shortcuts: [
      { keys: ["j", "k"], name: "move" },
      { keys: ["o", "Enter"], name: "open" },
      { keys: ["m"], name: "read" },
      { keys: ["s"], name: "favorite" },
      { keys: ["l"], name: "readLater" },
      { keys: ["v"], name: "original" },
    ],
  },
  {
    name: "article",
    shortcuts: [
      { keys: ["m"], name: "read" },
      { keys: ["s"], name: "favorite" },
      { keys: ["l"], name: "readLater" },
      { keys: ["v"], name: "original" },
      { keys: ["u"], name: "back" },
    ],
  },
  { name: "anywhere", shortcuts: [{ keys: ["?"], name: "help" }] },
] as const;

export function KeyboardShortcutList() {
  const translate = useTranslations("keyboardShortcuts");
  return (
    <div className={classes.groups}>
      {groups.map((group) => (
        <section key={group.name}>
          <Text size="sm" fw={650} c="dimmed" mb="xs">
            {translate(`groups.${group.name}`)}
          </Text>
          <dl className={classes.list}>
            {group.shortcuts.map((shortcut) => (
              <div key={shortcut.name} className={classes.row}>
                <dt>{translate(`actions.${shortcut.name}`)}</dt>
                <dd>
                  {shortcut.keys.map((key) => (
                    <Kbd key={key}>{key}</Kbd>
                  ))}
                </dd>
              </div>
            ))}
          </dl>
        </section>
      ))}
    </div>
  );
}
