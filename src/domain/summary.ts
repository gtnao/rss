// What a summary opens with: its sentence saying what the article is about,
// without the list of points after it and without Markdown's marks. Null for
// a summary that opens otherwise.
export function summaryLead(markdown: string): string | null {
  const line = markdown
    .split("\n")
    .map((each) => each.trim())
    .find((each) => each !== "");
  if (line == null || /^([-*+]|\d+\.)\s/.test(line)) {
    return null;
  }
  const text = line
    .replace(/^#+\s*/, "")
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/[*_`]/g, "")
    .trim();
  return text === "" ? null : text;
}
