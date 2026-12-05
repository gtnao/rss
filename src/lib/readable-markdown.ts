import { Readability } from "@mozilla/readability";
import { parseHTML } from "linkedom";
import TurndownService from "turndown";

const turndown = new TurndownService({
  headingStyle: "atx",
  hr: "---",
  bulletListMarker: "-",
  codeBlockStyle: "fenced",
});

// Sites name the language of a code block each in their own way, on the block
// or on what wraps it, and Turndown's own rule reads only one of them.
turndown.addRule("codeBlock", {
  filter: "pre",
  replacement: (_content, node) => {
    const code = (node.textContent ?? "").replace(/\n$/, "");
    // Longer than any run of backticks in the code, which would end it early.
    const longest = Math.max(
      2,
      ...(code.match(/`+/g) ?? []).map((run) => run.length),
    );
    const fence = "`".repeat(longest + 1);
    const language = codeLanguage(node as Element) ?? "";
    return `\n\n${fence}${language}\n${code}\n${fence}\n\n`;
  },
});

function codeLanguage(pre: Element): string | null {
  const candidates = [
    pre,
    pre.querySelector("code"),
    pre.parentElement,
    pre.parentElement?.parentElement,
  ];
  for (const element of candidates) {
    const named =
      element?.getAttribute("data-lang") ??
      element?.getAttribute("data-language") ??
      element
        ?.getAttribute("class")
        ?.match(/(?:^|\s)(?:language|lang|highlight-source)-(\S+)/)?.[1];
    // Some sites put a file name after the language, as in ruby:app.rb.
    const language = named?.split(":")[0]?.trim().toLowerCase();
    if (language != null && /^[a-z0-9+#._-]+$/.test(language)) {
      return language;
    }
  }
  return null;
}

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
  const markdown = turndown
    .turndown(document.body as unknown as HTMLElement)
    .trim();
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
