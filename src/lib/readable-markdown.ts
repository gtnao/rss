import { Readability } from "@mozilla/readability";
import { Defuddle } from "defuddle/node";
import { parseHTML } from "linkedom";

export type ReadablePage = {
  markdown: string;
  imageUrl: string | null;
  // What shows the page's content in place, where a service offers a player
  // for it. Null for a page that is only read.
  embed: { url: string; aspectRatio: number | null } | null;
  // What the page says of itself.
  title: string | null;
  excerpt: string | null;
  publishedAt: Date | null;
};

// The part of a web page that is its article, as Markdown, with the picture
// the page offers for links to it. Returns null for a page with nothing to
// read.
//
// Two libraries each do the part they are better at. Readability chooses
// which part of the page is the article: it leaves out more of what surrounds
// one on news sites. Defuddle then cleans what was chosen (links on headings,
// share buttons, markup of each site's own for code, footnotes and tables)
// and writes the Markdown.
export async function readablePage(input: {
  html: string;
  url: string;
}): Promise<ReadablePage | null> {
  const page = parseHTML(input.html).document;
  // Read before Readability, which takes the page apart.
  const imageUrl = linkImage(page as unknown as Document, input.url);
  const article = new Readability(page as unknown as Document, {
    // What tells Defuddle a share button from a paragraph, and a code block
    // its language.
    keepClasses: true,
  }).parse();
  if (article?.content == null) {
    return null;
  }
  const { document } = parseHTML(
    `<!doctype html><html><head></head><body><article>${article.content}</article></body></html>`,
  );
  const cleaned = await Defuddle(document as unknown as Document, input.url, {
    markdown: true,
    // Only what the page itself holds: no asking other services for it.
    useAsync: false,
  });
  const markdown = cleaned.content.trim();
  if (markdown === "") {
    return null;
  }
  const published =
    article.publishedTime == null ? null : new Date(article.publishedTime);
  return {
    markdown,
    imageUrl,
    embed: null,
    title: text(article.title),
    excerpt: text(article.excerpt),
    publishedAt:
      published == null || Number.isNaN(published.getTime()) ? null : published,
  };
}

function text(value: string | null | undefined): string | null {
  const trimmed = value?.replace(/\s+/g, " ").trim() ?? "";
  return trimmed === "" ? null : trimmed;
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
