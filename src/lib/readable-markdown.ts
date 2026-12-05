import { Readability } from "@mozilla/readability";
import { parseHTML } from "linkedom";
import TurndownService from "turndown";

const turndown = new TurndownService({
  headingStyle: "atx",
  hr: "---",
  bulletListMarker: "-",
  codeBlockStyle: "fenced",
});

// The part of a web page that is its article, as Markdown. Returns null for a
// page with nothing to read.
export function readableMarkdown(input: {
  html: string;
  url: string;
}): string | null {
  const page = parseHTML(input.html).document;
  const article = new Readability(page as unknown as Document).parse();
  if (article?.content == null) {
    return null;
  }
  const { document } = parseHTML(
    `<!doctype html><html><body>${article.content}</body></html>`,
  );
  // Markdown is read away from the page, where a relative address leads
  // nowhere.
  for (const [selector, attribute] of [
    ["a[href]", "href"],
    ["img[src]", "src"],
  ] as const) {
    for (const element of document.querySelectorAll(selector)) {
      const value = element.getAttribute(attribute);
      if (value != null && URL.canParse(value, input.url)) {
        element.setAttribute(attribute, new URL(value, input.url).href);
      }
    }
  }
  const markdown = turndown
    .turndown(document.body as unknown as HTMLElement)
    .trim();
  return markdown === "" ? null : markdown;
}
