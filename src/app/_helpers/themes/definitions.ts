// The color themes the app can be shown in, after the ones people pick for
// their editors. Each has a light and a dark side, and the color scheme
// decides which shows.

export type ThemeColors = {
  background: string;
  // The sidebar's background.
  surface: string;
  text: string;
  accent: string;
  syntax: {
    keyword: string;
    string: string;
    number: string;
    type: string;
    function: string;
    comment: string;
  };
};

export type ThemeDefinition = {
  name: string;
  label: string;
  light: ThemeColors;
  dark: ThemeColors;
};

// Mantine's own colors, which the app is shown in when nothing is chosen. Its
// values here are for showing a preview only: nothing is overridden for it.
export const defaultTheme = {
  name: "default",
  label: "Default",
  light: {
    background: "#ffffff",
    surface: "#f8f9fa",
    text: "#000000",
    accent: "#4c6ef5",
    syntax: {
      keyword: "#6741d9",
      string: "#099268",
      number: "#e8590c",
      type: "#1971c2",
      function: "#9c36b5",
      comment: "#868e96",
    },
  },
  dark: {
    background: "#242424",
    surface: "#1f1f1f",
    text: "#c9c9c9",
    accent: "#748ffc",
    syntax: {
      keyword: "#b197fc",
      string: "#63e6be",
      number: "#ffc078",
      type: "#74c0fc",
      function: "#e599f7",
      comment: "#828282",
    },
  },
} satisfies ThemeDefinition;

export const themes: ThemeDefinition[] = [
  defaultTheme,
  {
    name: "github",
    label: "GitHub",
    light: {
      background: "#ffffff",
      surface: "#f6f8fa",
      text: "#1f2328",
      accent: "#0969da",
      syntax: {
        keyword: "#cf222e",
        string: "#0a3069",
        number: "#0550ae",
        type: "#953800",
        function: "#8250df",
        comment: "#6e7781",
      },
    },
    dark: {
      background: "#0d1117",
      surface: "#010409",
      text: "#e6edf3",
      accent: "#58a6ff",
      syntax: {
        keyword: "#ff7b72",
        string: "#a5d6ff",
        number: "#79c0ff",
        type: "#ffa657",
        function: "#d2a8ff",
        comment: "#8b949e",
      },
    },
  },
  {
    name: "one",
    label: "One",
    light: {
      background: "#fafafa",
      surface: "#eaeaeb",
      text: "#383a42",
      accent: "#4078f2",
      syntax: {
        keyword: "#a626a4",
        string: "#50a14f",
        number: "#986801",
        type: "#c18401",
        function: "#4078f2",
        comment: "#a0a1a7",
      },
    },
    dark: {
      background: "#282c34",
      surface: "#21252b",
      text: "#abb2bf",
      accent: "#61afef",
      syntax: {
        keyword: "#c678dd",
        string: "#98c379",
        number: "#d19a66",
        type: "#e5c07b",
        function: "#61afef",
        comment: "#5c6370",
      },
    },
  },
  {
    name: "solarized",
    label: "Solarized",
    light: {
      background: "#fdf6e3",
      surface: "#eee8d5",
      text: "#586e75",
      accent: "#268bd2",
      syntax: {
        keyword: "#859900",
        string: "#2aa198",
        number: "#d33682",
        type: "#b58900",
        function: "#268bd2",
        comment: "#93a1a1",
      },
    },
    dark: {
      background: "#002b36",
      surface: "#073642",
      text: "#93a1a1",
      accent: "#268bd2",
      syntax: {
        keyword: "#859900",
        string: "#2aa198",
        number: "#d33682",
        type: "#b58900",
        function: "#268bd2",
        comment: "#586e75",
      },
    },
  },
  {
    name: "gruvbox",
    label: "Gruvbox",
    light: {
      background: "#fbf1c7",
      surface: "#ebdbb2",
      text: "#3c3836",
      accent: "#af3a03",
      syntax: {
        keyword: "#9d0006",
        string: "#79740e",
        number: "#8f3f71",
        type: "#b57614",
        function: "#427b58",
        comment: "#928374",
      },
    },
    dark: {
      background: "#282828",
      surface: "#1d2021",
      text: "#ebdbb2",
      accent: "#fe8019",
      syntax: {
        keyword: "#fb4934",
        string: "#b8bb26",
        number: "#d3869b",
        type: "#fabd2f",
        function: "#8ec07c",
        comment: "#928374",
      },
    },
  },
  {
    name: "catppuccin",
    label: "Catppuccin",
    light: {
      background: "#eff1f5",
      surface: "#e6e9ef",
      text: "#4c4f69",
      accent: "#8839ef",
      syntax: {
        keyword: "#8839ef",
        string: "#40a02b",
        number: "#fe640b",
        type: "#df8e1d",
        function: "#1e66f5",
        comment: "#9ca0b0",
      },
    },
    dark: {
      background: "#1e1e2e",
      surface: "#181825",
      text: "#cdd6f4",
      accent: "#cba6f7",
      syntax: {
        keyword: "#cba6f7",
        string: "#a6e3a1",
        number: "#fab387",
        type: "#f9e2af",
        function: "#89b4fa",
        comment: "#6c7086",
      },
    },
  },
  {
    name: "tokyo-night",
    label: "Tokyo Night",
    light: {
      background: "#e1e2e7",
      surface: "#d0d5e3",
      text: "#3760bf",
      accent: "#2e7de9",
      syntax: {
        keyword: "#9854f1",
        string: "#587539",
        number: "#b15c00",
        type: "#007197",
        function: "#2e7de9",
        comment: "#848cb5",
      },
    },
    dark: {
      background: "#1a1b26",
      surface: "#16161e",
      text: "#c0caf5",
      accent: "#7aa2f7",
      syntax: {
        keyword: "#bb9af7",
        string: "#9ece6a",
        number: "#ff9e64",
        type: "#2ac3de",
        function: "#7aa2f7",
        comment: "#565f89",
      },
    },
  },
  {
    name: "rose-pine",
    label: "Rosé Pine",
    light: {
      background: "#faf4ed",
      surface: "#f2e9e1",
      text: "#575279",
      accent: "#907aa9",
      syntax: {
        keyword: "#286983",
        string: "#ea9d34",
        number: "#d7827e",
        type: "#56949f",
        function: "#907aa9",
        comment: "#9893a5",
      },
    },
    dark: {
      background: "#191724",
      surface: "#1f1d2e",
      text: "#e0def4",
      accent: "#c4a7e7",
      syntax: {
        keyword: "#31748f",
        string: "#f6c177",
        number: "#ebbcba",
        type: "#9ccfd8",
        function: "#c4a7e7",
        comment: "#6e6a86",
      },
    },
  },
  {
    name: "nord",
    label: "Nord",
    // Nord is a dark theme; its light side here is built from its own Snow
    // Storm colors, with the code colors darkened to be read on them.
    light: {
      background: "#eceff4",
      surface: "#e5e9f0",
      text: "#2e3440",
      accent: "#5e81ac",
      syntax: {
        keyword: "#5e81ac",
        string: "#5b8a4a",
        number: "#9a6f93",
        type: "#c08a2b",
        function: "#3b7f8c",
        comment: "#8c93a3",
      },
    },
    dark: {
      background: "#2e3440",
      surface: "#272c36",
      text: "#d8dee9",
      accent: "#88c0d0",
      syntax: {
        keyword: "#81a1c1",
        string: "#a3be8c",
        number: "#b48ead",
        type: "#8fbcbb",
        function: "#88c0d0",
        comment: "#616e88",
      },
    },
  },
  {
    name: "dracula",
    label: "Dracula",
    // The light side is Alucard, Dracula's own light theme.
    light: {
      background: "#fffbeb",
      surface: "#f3eeda",
      text: "#1f1f1f",
      accent: "#644ac9",
      syntax: {
        keyword: "#a3144d",
        string: "#846e15",
        number: "#644ac9",
        type: "#036a96",
        function: "#14710a",
        comment: "#6c664b",
      },
    },
    dark: {
      background: "#282a36",
      surface: "#21222c",
      text: "#f8f8f2",
      accent: "#bd93f9",
      syntax: {
        keyword: "#ff79c6",
        string: "#f1fa8c",
        number: "#bd93f9",
        type: "#8be9fd",
        function: "#50fa7b",
        comment: "#6272a4",
      },
    },
  },
  {
    name: "everforest",
    label: "Everforest",
    light: {
      background: "#fdf6e3",
      surface: "#f4f0d9",
      text: "#5c6a72",
      accent: "#8da101",
      syntax: {
        keyword: "#f85552",
        string: "#8da101",
        number: "#df69ba",
        type: "#dfa000",
        function: "#35a77c",
        comment: "#939f91",
      },
    },
    dark: {
      background: "#2d353b",
      surface: "#232a2e",
      text: "#d3c6aa",
      accent: "#a7c080",
      syntax: {
        keyword: "#e67e80",
        string: "#a7c080",
        number: "#d699b6",
        type: "#dbbc7f",
        function: "#83c092",
        comment: "#859289",
      },
    },
  },
  {
    name: "kanagawa",
    label: "Kanagawa",
    light: {
      background: "#f2ecbc",
      surface: "#e5ddb0",
      text: "#545464",
      accent: "#4d699b",
      syntax: {
        keyword: "#624c83",
        string: "#6f894e",
        number: "#b35b79",
        type: "#597b75",
        function: "#4d699b",
        comment: "#8a8980",
      },
    },
    dark: {
      background: "#1f1f28",
      surface: "#16161d",
      text: "#dcd7ba",
      accent: "#7e9cd8",
      syntax: {
        keyword: "#957fb8",
        string: "#98bb6c",
        number: "#d27e99",
        type: "#7aa89f",
        function: "#7e9cd8",
        comment: "#727169",
      },
    },
  },
];

export function findTheme(name: string | null | undefined): ThemeDefinition {
  return themes.find((theme) => theme.name === name) ?? defaultTheme;
}
