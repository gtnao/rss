import { createTheme, DEFAULT_THEME } from "@mantine/core";
import classes from "./theme.module.css";

// What every color theme shares. The colors themselves come from the chosen
// theme (see _helpers/themes): Mantine's palette, and the --app-* variables
// for what Mantine has no name for. Components refer to variables only.
export const baseTheme = createTheme({
  primaryColor: "indigo",
  primaryShade: { light: 6, dark: 4 },
  autoContrast: true,
  defaultRadius: "md",
  // Japanese fonts after the system's own, which has no Japanese glyphs on
  // some systems.
  fontFamily: `-apple-system, BlinkMacSystemFont, "Segoe UI", "Hiragino Sans", "Noto Sans JP", "Yu Gothic UI", Meiryo, ${DEFAULT_THEME.fontFamily}`,
  headings: {
    fontWeight: "700",
    sizes: {
      h1: { fontSize: "1.625rem", lineHeight: "1.4" },
      h2: { fontSize: "1.375rem", lineHeight: "1.45" },
      h3: { fontSize: "1.1875rem", lineHeight: "1.5" },
      h4: { fontSize: "1.0625rem", lineHeight: "1.55" },
    },
  },
  lineHeights: { sm: "1.6", md: "1.7" },
  components: {
    ActionIcon: { classNames: { root: classes.actionIcon } },
    Burger: { classNames: { root: classes.touchArea } },
    Anchor: { defaultProps: { underline: "hover" } },
    Button: { defaultProps: { fw: 600 }, classNames: { root: classes.button } },
    // A long label is cut short instead of widening the menu.
    Menu: { styles: { itemLabel: { minWidth: 0 } } },
    Tooltip: { defaultProps: { withArrow: true, openDelay: 300 } },
  },
});

// Named after what they are for, in terms of Mantine's scales, which each
// color theme fills with its own colors.
export const baseVariables = {
  variables: {
    // How wide a line of an article runs.
    "--app-width-reading": "44rem",
    "--app-width-list": "50rem",
    "--app-width-form": "34rem",
    "--app-height-bar": "3.25rem",
  },
  light: {
    "--app-color-sidebar": "var(--mantine-color-gray-0)",
    "--app-color-hover": "var(--mantine-color-gray-1)",
    "--app-color-active": "var(--mantine-color-gray-2)",
    "--app-color-border": "var(--mantine-color-gray-2)",
    "--app-color-placeholder": "var(--mantine-color-gray-1)",
    "--app-color-accent-text": "var(--mantine-color-indigo-7)",
  },
  dark: {
    "--app-color-sidebar": "var(--mantine-color-dark-8)",
    "--app-color-hover": "var(--mantine-color-dark-6)",
    "--app-color-active": "var(--mantine-color-dark-5)",
    "--app-color-border": "var(--mantine-color-dark-5)",
    "--app-color-placeholder": "var(--mantine-color-dark-6)",
    "--app-color-accent-text": "var(--mantine-color-indigo-3)",
  },
};
