import { franc } from "franc-min";

// How much of a text is looked at to tell its language.
const sampledLength = 4_000;
// The share of kana among the letters of a text that is surely Japanese.
// Japanese prose is a third kana or more. A text in another language that
// quotes some Japanese stays far below.
const japaneseKanaShare = 0.15;

// The languages the app itself speaks.
export const appLanguages = ["ja", "en"] as const;
export type AppLanguage = (typeof appLanguages)[number];
export const defaultAppLanguage: AppLanguage = "ja";

// The languages articles can be translated into and summarized in (as in
// BCP 47), each with the code the telling of a text's language answers with
// (ISO 639-3).
const contentLanguageCodes = {
  ja: "jpn",
  en: "eng",
  zh: "cmn",
  ko: "kor",
  es: "spa",
  fr: "fra",
  de: "deu",
  pt: "por",
  it: "ita",
  ru: "rus",
} as const;
export type ContentLanguage = keyof typeof contentLanguageCodes;
export const contentLanguages = Object.keys(
  contentLanguageCodes,
) as ContentLanguage[];

// Whether the text (Markdown) is surely written in the language (as in BCP
// 47: ja). Told from the text itself, not from what its page or feed
// declares, which is wrong for single articles. Where it cannot be told the
// answer is no, which errs on the side of offering a translation that is
// not needed.
export function isWrittenIn(markdown: string, language: string): boolean {
  const prose = markdown
    // Code is not prose in any language.
    .replace(/```[\s\S]*?```/g, "")
    .replace(/`[^`\n]*`/g, "")
    // Addresses of links and pictures.
    .replace(/\]\([^)]*\)/g, "]")
    .slice(0, sampledLength);
  const letters = prose.match(/\p{L}/gu)?.length ?? 0;
  const kana =
    prose.match(/[\p{Script=Hiragana}\p{Script=Katakana}]/gu)?.length ?? 0;
  const japanese = letters > 0 && kana / letters >= japaneseKanaShare;
  if (language === "ja" || japanese) {
    return language === "ja" && japanese;
  }
  const code = (contentLanguageCodes as Record<string, string>)[language];
  return (
    code != null &&
    franc(prose, { only: Object.values(contentLanguageCodes) }) === code
  );
}
