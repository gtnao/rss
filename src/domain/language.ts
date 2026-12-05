// How much of a text is looked at to tell its language.
const sampledLength = 4_000;
// The share of kana among the letters of a text that is surely Japanese.
// Japanese prose is a third kana or more. A text in another language that
// quotes some Japanese stays far below.
const japaneseKanaShare = 0.15;

// Whether the text (Markdown) is surely written in the language (as in BCP
// 47: ja). Told from the text itself, not from what its page or feed
// declares, which is wrong for single articles. Only Japanese is told: for
// any other language the answer is no, which errs on the side of offering a
// translation that is not needed.
export function isWrittenIn(markdown: string, language: string): boolean {
  if (language !== "ja") {
    return false;
  }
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
  return letters > 0 && kana / letters >= japaneseKanaShare;
}
