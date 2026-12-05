import { parseHTML } from "linkedom";

export type Translatable = {
  // What is to be translated, each a piece of HTML that stands on its own.
  segments: string[];
  // The whole again, with the translations given in the order of the
  // segments in place of them.
  assemble(translated: string[]): Element;
};

// Takes a document apart for a translator that keeps HTML as it is. Code
// blocks are left out, and code within a sentence is marked to be left as it
// is, in the way translators agree on.
export function translatableHtml(html: string): Translatable {
  const { document } = parseHTML(
    `<!doctype html><html><body>${html}</body></html>`,
  );
  for (const code of document.querySelectorAll("code")) {
    code.setAttribute("translate", "no");
  }
  const blocks = [...document.body.children];
  const translated = blocks.filter(
    (block) =>
      block.tagName !== "PRE" && (block.textContent ?? "").trim() !== "",
  );
  return {
    segments: translated.map((block) => block.outerHTML),
    assemble(translations) {
      const pieces = blocks.map((block) => {
        const index = translated.indexOf(block);
        return index === -1
          ? block.outerHTML
          : (translations[index] ?? block.outerHTML);
      });
      return parseHTML(
        `<!doctype html><html><body>${pieces.join("\n")}</body></html>`,
      ).document.body;
    },
  };
}

export function textToHtml(text: string): string {
  const { document } = parseHTML("<!doctype html><html><body></body></html>");
  const holder = document.createElement("span");
  holder.textContent = text;
  return holder.innerHTML;
}

export function htmlToText(html: string): string {
  const { document } = parseHTML(
    `<!doctype html><html><body><span>${html}</span></body></html>`,
  );
  return (document.body.textContent ?? "").trim();
}
