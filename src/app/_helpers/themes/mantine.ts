import { generateColorsMap } from "@mantine/colors-generator";
import {
  type CSSVariablesResolver,
  type MantineColorsTuple,
  type MantineThemeOverride,
  mergeThemeOverrides,
  virtualColor,
} from "@mantine/core";
import chroma from "chroma-js";
import { baseTheme, baseVariables } from "@/app/theme";
import {
  defaultTheme,
  type ThemeColors,
  type ThemeDefinition,
} from "./definitions";

type MantineTheme = {
  theme: MantineThemeOverride;
  cssVariablesResolver: CSSVariablesResolver;
};

// A theme is given to Mantine as the scales it builds everything from, so
// that every component follows it: the grays the light side is drawn in, the
// darks the dark side is drawn in, and the accent.
function mantineTheme(definition: ThemeDefinition): MantineTheme {
  const syntax = (colors: ThemeColors) => ({
    "--app-syntax-keyword": colors.syntax.keyword,
    "--app-syntax-string": colors.syntax.string,
    "--app-syntax-number": colors.syntax.number,
    "--app-syntax-type": colors.syntax.type,
    "--app-syntax-function": colors.syntax.function,
    "--app-syntax-comment": colors.syntax.comment,
  });
  if (definition === defaultTheme) {
    return {
      theme: baseTheme,
      cssVariablesResolver: () => ({
        variables: baseVariables.variables,
        light: { ...baseVariables.light, ...syntax(definition.light) },
        dark: { ...baseVariables.dark, ...syntax(definition.dark) },
      }),
    };
  }
  const { light, dark } = definition;
  const lightAccent = generateColorsMap(light.accent);
  const darkAccent = generateColorsMap(dark.accent);
  return {
    theme: mergeThemeOverrides(baseTheme, {
      white: light.background,
      black: light.text,
      primaryColor: "accent",
      primaryShade: {
        light: shade(lightAccent.baseColorIndex),
        dark: shade(darkAccent.baseColorIndex),
      },
      colors: {
        gray: scale(light.background, light.text, lightSteps),
        dark: darkScale(dark),
        accentLight: tuple(lightAccent.colors.map((color) => color.hex())),
        accentDark: tuple(darkAccent.colors.map((color) => color.hex())),
        accent: virtualColor({
          name: "accent",
          light: "accentLight",
          dark: "accentDark",
        }),
      },
    }),
    cssVariablesResolver: () => ({
      variables: baseVariables.variables,
      light: {
        ...baseVariables.light,
        ...syntax(light),
        "--app-color-sidebar": light.surface,
        "--app-color-accent-text": light.accent,
      },
      dark: {
        ...baseVariables.dark,
        ...syntax(dark),
        "--app-color-sidebar": dark.surface,
        "--app-color-accent-text": dark.accent,
      },
    }),
  };
}

// How far from the background toward the text each gray lies. Mantine draws
// subtle backgrounds with the first, borders with the middle and dimmed text
// with the later ones.
const lightSteps = [0.04, 0.08, 0.13, 0.2, 0.3, 0.45, 0.58, 0.7, 0.84, 0.94];

function scale(from: string, to: string, steps: number[]) {
  return tuple(steps.map((step) => chroma.mix(from, to, step, "rgb").hex()));
}

// Mantine's dark scale runs from the text (0) through dimmed text (2),
// borders (4) and raised surfaces (5, 6) to the background (7), and on to
// two shades deeper than it.
function darkScale(colors: ThemeColors) {
  const toward = (amount: number) =>
    chroma.mix(colors.background, colors.text, amount, "rgb").hex();
  return tuple([
    colors.text,
    toward(0.82),
    toward(0.6),
    toward(0.42),
    toward(0.2),
    toward(0.13),
    toward(0.07),
    colors.background,
    chroma(colors.background).darken(0.25).hex(),
    chroma(colors.background).darken(0.5).hex(),
  ]);
}

function tuple(colors: string[]): MantineColorsTuple {
  return colors as unknown as MantineColorsTuple;
}

function shade(index: number) {
  return index as 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9;
}

// Worked out when first asked for and kept: working every theme out as the
// app starts would spend, on the first request an instance answers, time
// the Worker is not given.
const mantineThemes = new Map<string, MantineTheme>();

export function mantineThemeFor(definition: ThemeDefinition): MantineTheme {
  const made = mantineThemes.get(definition.name);
  if (made != null) {
    return made;
  }
  const theme = mantineTheme(definition);
  mantineThemes.set(definition.name, theme);
  return theme;
}
