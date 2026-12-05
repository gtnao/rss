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
  // What the page says of itself for links to it, which a site writes for
  // each article. Readability's own guesses are the fallback: on some sites
  // it takes the article's section for its title, and the site's description
  // for its excerpt.
  const described = {
    title: meta(page as unknown as Document, 'meta[property="og:title"]'),
    excerpt: meta(
      page as unknown as Document,
      'meta[property="og:description"]',
    ),
    published:
      meta(
        page as unknown as Document,
        'meta[property="article:published_time"]',
      ) ?? /"datePublished":\s*"([^"]+)"/.exec(input.html)?.[1],
  };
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
  const publishedTime = described.published ?? article.publishedTime;
  const published = publishedTime == null ? null : new Date(publishedTime);
  return {
    markdown,
    imageUrl,
    embed: null,
    title: described.title ?? text(article.title),
    excerpt: described.excerpt ?? text(article.excerpt),
    publishedAt:
      published == null || Number.isNaN(published.getTime()) ? null : published,
  };
}

function meta(page: Document, selector: string): string | null {
  return text(page.querySelector(selector)?.getAttribute("content"));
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
