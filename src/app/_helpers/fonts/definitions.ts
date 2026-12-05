import bizUdpGothicRegular from "@fontsource/biz-udpgothic/400.css?url";
import bizUdpGothicBold from "@fontsource/biz-udpgothic/700.css?url";
import ibmPlexSansJpRegular from "@fontsource/ibm-plex-sans-jp/400.css?url";
import ibmPlexSansJpMedium from "@fontsource/ibm-plex-sans-jp/500.css?url";
import ibmPlexSansJpBold from "@fontsource/ibm-plex-sans-jp/700.css?url";
import kleeOneRegular from "@fontsource/klee-one/400.css?url";
import kleeOneSemiBold from "@fontsource/klee-one/600.css?url";
import lineSeedJpRegular from "@fontsource/line-seed-jp/400.css?url";
import lineSeedJpBold from "@fontsource/line-seed-jp/700.css?url";
import shipporiMinchoRegular from "@fontsource/shippori-mincho/400.css?url";
import shipporiMinchoMedium from "@fontsource/shippori-mincho/500.css?url";
import shipporiMinchoBold from "@fontsource/shippori-mincho/700.css?url";
import zenKakuGothicNewRegular from "@fontsource/zen-kaku-gothic-new/400.css?url";
import zenKakuGothicNewMedium from "@fontsource/zen-kaku-gothic-new/500.css?url";
import zenKakuGothicNewBold from "@fontsource/zen-kaku-gothic-new/700.css?url";
import zenMaruGothicRegular from "@fontsource/zen-maru-gothic/400.css?url";
import zenMaruGothicMedium from "@fontsource/zen-maru-gothic/500.css?url";
import zenMaruGothicBold from "@fontsource/zen-maru-gothic/700.css?url";
import mPlus2 from "@fontsource-variable/m-plus-2/index.css?url";
import notoSansJp from "@fontsource-variable/noto-sans-jp/index.css?url";
import notoSerifJp from "@fontsource-variable/noto-serif-jp/index.css?url";

export type FontDefinition = {
  name: string;
  // The font's own name, which is the same in every language. Null for the
  // one that has none, which the messages name.
  label: string | null;
  // What the page is written in, the font first.
  family: string;
  // Where the font is described to the browser, which then loads only the
  // pieces holding the letters a page uses. None for a font the device has.
  stylesheets: string[];
};

// Japanese fonts after the system's own, which has no Japanese glyphs on
// some systems.
const systemSans = `-apple-system, BlinkMacSystemFont, "Segoe UI", "Hiragino Sans", "Noto Sans JP", "Yu Gothic UI", Meiryo, sans-serif`;
const systemSerif = `"Hiragino Mincho ProN", "Yu Mincho", serif`;

export const defaultFont: FontDefinition = {
  name: "system",
  label: null,
  family: systemSans,
  stylesheets: [],
};

// The fonts the app can be read in. Those the device may lack are served by
// the app itself, not asked of another service.
export const fonts: FontDefinition[] = [
  defaultFont,
  {
    name: "noto-sans-jp",
    label: "Noto Sans JP",
    family: `"Noto Sans JP Variable", ${systemSans}`,
    stylesheets: [notoSansJp],
  },
  {
    name: "noto-serif-jp",
    label: "Noto Serif JP",
    family: `"Noto Serif JP Variable", ${systemSerif}`,
    stylesheets: [notoSerifJp],
  },
  {
    name: "zen-maru-gothic",
    label: "Zen Maru Gothic",
    family: `"Zen Maru Gothic", ${systemSans}`,
    stylesheets: [zenMaruGothicRegular, zenMaruGothicMedium, zenMaruGothicBold],
  },
  {
    name: "biz-udpgothic",
    label: "BIZ UDPGothic",
    family: `"BIZ UDPGothic", ${systemSans}`,
    stylesheets: [bizUdpGothicRegular, bizUdpGothicBold],
  },
  {
    name: "ibm-plex-sans-jp",
    label: "IBM Plex Sans JP",
    family: `"IBM Plex Sans JP", ${systemSans}`,
    stylesheets: [ibmPlexSansJpRegular, ibmPlexSansJpMedium, ibmPlexSansJpBold],
  },
  {
    name: "m-plus-2",
    label: "M PLUS 2",
    family: `"M PLUS 2 Variable", ${systemSans}`,
    stylesheets: [mPlus2],
  },
  {
    name: "zen-kaku-gothic-new",
    label: "Zen Kaku Gothic New",
    family: `"Zen Kaku Gothic New", ${systemSans}`,
    stylesheets: [
      zenKakuGothicNewRegular,
      zenKakuGothicNewMedium,
      zenKakuGothicNewBold,
    ],
  },
  {
    name: "line-seed-jp",
    label: "LINE Seed JP",
    family: `"LINE Seed JP", ${systemSans}`,
    stylesheets: [lineSeedJpRegular, lineSeedJpBold],
  },
  {
    name: "shippori-mincho",
    label: "Shippori Mincho",
    family: `"Shippori Mincho", ${systemSerif}`,
    stylesheets: [
      shipporiMinchoRegular,
      shipporiMinchoMedium,
      shipporiMinchoBold,
    ],
  },
  {
    name: "klee-one",
    label: "Klee One",
    family: `"Klee One", ${systemSans}`,
    stylesheets: [kleeOneRegular, kleeOneSemiBold],
  },
];

export function findFont(name: string | null | undefined): FontDefinition {
  return fonts.find((font) => font.name === name) ?? defaultFont;
}
