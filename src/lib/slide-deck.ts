import { parseHTML } from "linkedom";
import { htmlToMarkdown } from "./html-markdown";
import type { ReadablePage } from "./readable-markdown";

type Slide = { number: number; text: string };

type Deck = {
  // The address of the service's player for the deck.
  embedUrl: string;
  // Width over height. Null where the page does not tell.
  aspectRatio: number | null;
  slides: Slide[];
  // The deck's name, where the page's own title says more than that.
  title: string | null;
};

// A service that keeps slide decks: which of its pages are decks, and where
// in such a page the deck is.
type Service = {
  isDeck(url: URL): boolean;
  read(page: Document, url: URL): Deck | null;
};

const speakerDeck: Service = {
  // A deck is at /<user>/<deck>.
  isDeck: (url) =>
    url.hostname === "speakerdeck.com" &&
    /^\/[\w-]+\/[\w-]+\/?$/.test(url.pathname),
  read(page) {
    const player = page.querySelector(".speakerdeck-embed[data-id]");
    const id = player?.getAttribute("data-id") ?? "";
    if (!/^[0-9a-f]+$/.test(id)) {
      return null;
    }
    const transcripts = [
      ...page.querySelectorAll("#transcript .slide-transcript"),
    ];
    return {
      embedUrl: `https://speakerdeck.com/player/${id}`,
      aspectRatio: positive(player?.getAttribute("data-ratio")),
      slides: transcripts.map((transcript, index) => ({
        number: index + 1,
        // A slide without text is given as an italic note that says so. The
        // text of one with text is cut in two by the markup, anywhere.
        text:
          transcript.querySelector(".font-italic") == null
            ? (transcript.textContent ?? "").replace(/\s+/g, " ")
            : "",
      })),
      title: null,
    };
  },
};

const docswell: Service = {
  // A deck is at /s/<user>/<id>-<date>.
  isDeck: (url) =>
    url.hostname === "www.docswell.com" &&
    /^\/s\/[\w-]+\/[\w-]+\/?$/.test(url.pathname),
  read(page) {
    const player = page.querySelector("script.docswell-embed[data-src]");
    const source = URL.parse(player?.getAttribute("data-src") ?? "");
    if (
      source?.hostname !== "www.docswell.com" ||
      !/^\/slide\/\w+\/embed$/.test(source.pathname)
    ) {
      return null;
    }
    // Given as height over width.
    const aspect = positive(player?.getAttribute("data-aspect"));
    const slides: Slide[] = [];
    for (const link of page.querySelectorAll("a[data-page]")) {
      const number = Number(link.getAttribute("data-page"));
      const text = link.nextElementSibling?.querySelector("p")?.textContent;
      if (Number.isInteger(number) && text != null) {
        slides.push({ number, text });
      }
    }
    return {
      embedUrl: `https://www.docswell.com${source.pathname}`,
      aspectRatio: aspect == null ? null : 1 / aspect,
      slides,
      // The page's title has the service's name after it.
      title: headline(page),
    };
  },
};

const services = [speakerDeck, docswell];

// Whether the address is a slide deck's on a service whose decks are read.
export function isSlideDeckUrl(value: string): boolean {
  const url = URL.parse(value);
  return url != null && services.some((service) => service.isDeck(url));
}

// A slide deck's page: the service's player to show it with, and the text of
// its slides as Markdown, each under its number. Returns null for a page that
// is not a deck of a service known here.
export function slideDeckPage(input: {
  html: string;
  url: string;
}): ReadablePage | null {
  const url = URL.parse(input.url);
  const service =
    url == null ? null : services.find((service) => service.isDeck(url));
  if (url == null || service == null) {
    return null;
  }
  const page = parseHTML(input.html).document as unknown as Document;
  const deck = service.read(page, url);
  if (deck == null) {
    return null;
  }
  const { document } = parseHTML("<!doctype html><html><body></body></html>");
  const texts: string[] = [];
  for (const slide of deck.slides) {
    const paragraphs = paragraphsOf(slide.text);
    if (paragraphs.length === 0) {
      continue;
    }
    const heading = document.createElement("h4");
    heading.textContent = String(slide.number);
    document.body.appendChild(heading);
    for (const text of paragraphs) {
      const paragraph = document.createElement("p");
      paragraph.textContent = text;
      document.body.appendChild(paragraph);
      texts.push(text);
    }
  }
  const description = meta(page, 'meta[property="og:description"]');
  const published = /"datePublished":\s*"([^"]+)"/.exec(input.html)?.[1];
  const publishedAt = published == null ? null : new Date(published);
  return {
    markdown: htmlToMarkdown(document.body as unknown as HTMLElement),
    imageUrl: httpUrl(meta(page, 'meta[property="og:image"]'), input.url),
    embed: { url: deck.embedUrl, aspectRatio: deck.aspectRatio },
    title: deck.title ?? meta(page, 'meta[property="og:title"]'),
    excerpt: description ?? (texts.length === 0 ? null : texts.join(" ")),
    publishedAt:
      publishedAt == null || Number.isNaN(publishedAt.getTime())
        ? null
        : publishedAt,
  };
}

const cjk = /[　-ヿ㐀-鿿＀-￯]/;

// The text of a slide as paragraphs. It comes broken into lines where the
// slide broke them: lines are joined, with no space between characters of
// scripts written without spaces, and an empty line parts two paragraphs.
function paragraphsOf(text: string): string[] {
  return text
    .split(/\n\s*\n/)
    .map((block) =>
      block
        .split("\n")
        .map((line) => line.replace(/\s+/g, " ").trim())
        .filter((line) => line !== "")
        .reduce(
          (joined, line) =>
            joined === ""
              ? line
              : cjk.test(joined.slice(-1)) && cjk.test(line[0] ?? "")
                ? joined + line
                : `${joined} ${line}`,
          "",
        ),
    )
    .filter((paragraph) => paragraph !== "");
}

// The headline the page gives of itself as structured data.
function headline(page: Document): string | null {
  for (const script of page.querySelectorAll(
    'script[type="application/ld+json"]',
  )) {
    try {
      const data: unknown = JSON.parse(script.textContent ?? "");
      const value =
        typeof data === "object" && data != null && "headline" in data
          ? data.headline
          : null;
      if (typeof value === "string" && value.trim() !== "") {
        return value.trim();
      }
    } catch {
      // Not JSON: nothing to read from it.
    }
  }
  return null;
}

function meta(page: Document, selector: string): string | null {
  const value = page.querySelector(selector)?.getAttribute("content")?.trim();
  return value == null || value === "" ? null : value;
}

function httpUrl(value: string | null, base: string): string | null {
  const url = value == null ? null : URL.parse(value, base);
  return url?.protocol === "https:" || url?.protocol === "http:"
    ? url.href
    : null;
}

function positive(value: string | null | undefined): number | null {
  const number = Number(value);
  return value != null && Number.isFinite(number) && number > 0 ? number : null;
}
