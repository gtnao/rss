import {
  strikethrough,
  tables,
  taskListItems,
} from "@joplin/turndown-plugin-gfm";
import { marked } from "marked";
import TurndownService from "turndown";

const turndown = new TurndownService({
  headingStyle: "atx",
  hr: "---",
  bulletListMarker: "-",
  codeBlockStyle: "fenced",
  // Not "_": that marks emphasis only between spaces, and Japanese text,
  // which a translation is often in, has none around a word.
  emDelimiter: "*",
});

// What Markdown itself has no form for: tables, struck text and task lists.
turndown.use([tables, strikethrough, taskListItems]);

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

// Takes the HTML as text, which the converter parses itself: its table rules
// ask a table for its rows, which the parser used elsewhere here (linkedom)
// does not give, and every table came out as its cells run together.
export function htmlToMarkdown(html: string): string {
  return turndown.turndown(html).trim();
}

// Raw HTML in the Markdown comes out as it is: the result is for a program to
// read, not for a browser to show.
export function markdownToHtml(markdown: string): string {
  return marked.parse(markdown, { async: false, gfm: true });
}
