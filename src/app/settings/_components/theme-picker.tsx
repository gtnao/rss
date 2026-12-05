import { IconCheck } from "@tabler/icons-react";
import { useFetcher } from "react-router";
import type {
  ThemeColors,
  ThemeDefinition,
} from "@/app/_helpers/themes/definitions";
import { Form } from "@/components/form";
import classes from "./theme-picker.module.css";

type Props = { themes: ThemeDefinition[]; chosen: string };

export function ThemePicker({ themes, chosen }: Props) {
  const fetcher = useFetcher();
  // Shown as chosen from the click, before the server has answered.
  const pending = fetcher.formData?.get("theme");
  const shown = typeof pending === "string" ? pending : chosen;
  return (
    <Form
      className={classes.grid}
      onSubmit={(event) => {
        event.preventDefault();
        const button = (event.nativeEvent as SubmitEvent).submitter;
        if (button instanceof HTMLButtonElement) {
          void fetcher.submit(
            { intent: "theme", theme: button.value },
            { method: "post" },
          );
        }
      }}
    >
      {themes.map((theme) => (
        <button
          key={theme.name}
          type="submit"
          name="theme"
          value={theme.name}
          className={classes.card}
          aria-pressed={theme.name === shown}
        >
          <span className={classes.preview} aria-hidden>
            <Half colors={theme.light} />
            <Half colors={theme.dark} />
          </span>
          <span className={classes.label}>
            {theme.label}
            {theme.name === shown && <IconCheck size={16} stroke={2.4} />}
          </span>
        </button>
      ))}
    </Form>
  );
}

// One side of a theme in miniature: its page, a line of text and its code
// colors. The colors are the theme's own, not the app's.
function Half({ colors }: { colors: ThemeColors }) {
  return (
    <span className={classes.half} style={{ background: colors.background }}>
      <span
        className={classes.bar}
        style={{ background: colors.text, width: "70%" }}
      />
      <span
        className={classes.bar}
        style={{ background: colors.accent, width: "45%" }}
      />
      <span className={classes.dots}>
        {[
          colors.syntax.keyword,
          colors.syntax.string,
          colors.syntax.number,
          colors.syntax.type,
          colors.syntax.function,
        ].map((color) => (
          <span
            key={color}
            className={classes.dot}
            style={{ background: color }}
          />
        ))}
      </span>
    </span>
  );
}
