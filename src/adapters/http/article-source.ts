import { readText } from "@/adapters/http/read-text";
import { readablePage } from "@/lib/readable-markdown";
import { slideDeckPage } from "@/lib/slide-deck";
import type { ArticleSource } from "@/ports/article-source";

type Config = { timeoutMs: number; maxBytes: number };

export function createHttpArticleSource(config: Config): ArticleSource {
  return {
    async fetch({ url }) {
      const read = (address: string) =>
        readText(address, {
          ...config,
          accept: "text/html, application/xhtml+xml",
        });
      let html = await read(url);
      // A page that only sends the reader on: the article is where it sends.
      const onward = html == null ? null : redirectTarget(html, url);
      if (onward != null) {
        html = await read(onward);
      }
      if (html == null) {
        return { ok: false, reason: "unreachable" };
      }
      // A slide deck is read as one: read as an article it is the page
      // around the deck.
      const page =
        slideDeckPage({ html, url }) ?? (await readablePage({ html, url }));
      if (page == null || isRefusal(page.markdown)) {
        return { ok: false, reason: "unreadable" };
      }
      return { ok: true, ...page };
    },
  };
}

// Longer than this, a page is not one that only redirects.
const redirectPageLength = 10_000;

// Where a page sends the reader at once by a meta element, which the fetch
// does not follow as it does a redirect by the server.
function redirectTarget(html: string, url: string): string | null {
  if (html.length > redirectPageLength) {
    return null;
  }
  const target = html.match(
    /<meta[^>]+http-equiv=["']?refresh["']?[^>]*content=["']?\s*\d+\s*;\s*url=([^"'>\s]+)/i,
  )?.[1];
  const onward = target == null ? null : URL.parse(target, url);
  return onward == null ||
    (onward.protocol !== "https:" && onward.protocol !== "http:") ||
    onward.href === url
    ? null
    : onward.href;
}

// Longer than this, the text is an article whatever phrases it has.
const refusalLength = 1_000;

const refusals = [
  "please verify you are a human",
  "checking your browser",
  "enable javascript and cookies",
  "just a moment",
  "attention required",
  "access denied",
];

// Whether what was read is a site's refusal to show the page to a program,
// which reads as a short article.
function isRefusal(markdown: string): boolean {
  if (markdown.length > refusalLength) {
    return false;
  }
  const text = markdown.toLowerCase();
  return refusals.some((phrase) => text.includes(phrase));
}
