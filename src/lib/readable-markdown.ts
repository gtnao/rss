import { Readability } from "@mozilla/readability";
import { parseHTML } from "linkedom";
import { htmlToMarkdown } from "./html-markdown";

export type ReadablePage = { markdown: string; imageUrl: string | null };

// The part of a web page that is its article, as Markdown, with the picture
// the page offers for links to it. Returns null for a page with nothing to
// read.
export function readablePage(input: {
  html: string;
  url: string;
}): ReadablePage | null {
  const page = parseHTML(input.html).document;
  // Read before Readability, which takes the page apart.
  const imageUrl = linkImage(page as unknown as Document, input.url);
  const article = new Readability(page as unknown as Document, {
    // A code block names its language in a class.
    keepClasses: true,
  }).parse();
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
  const markdown = htmlToMarkdown(document.body);
  return markdown === "" ? null : { markdown, imageUrl };
}

function linkImage(page: Document, url: string): string | null {
  for (const selector of [
    'meta[property="og:image"]',
    'meta[name="twitter:image"]',
  ]) {
    const value = page.querySelector(selector)?.getAttribute("content");
    const image = value == null ? null : URL.parse(value.trim(), url);
    if (image?.protocol === "https:" || image?.protocol === "http:") {
      return image.href;
    }
  }
  return null;
}
