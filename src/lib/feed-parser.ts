import { parseFeed as parse } from "feedsmith";

export type ParsedFeed = {
  title: string | null;
  link: string | null;
  items: ParsedFeedItem[];
};

export type ParsedFeedItem = {
  title: string | null;
  link: string | null;
  content: string | null;
  published: Date | null;
};

type AtomLink = { href?: string; rel?: string };

// Reads RSS, RSS 1.0 (RDF), Atom and JSON Feed into one shape. Returns null
// for anything else.
export function parseFeed(text: string): ParsedFeed | null {
  let parsed: ReturnType<typeof parse>;
  try {
    parsed = parse(text);
  } catch {
    return null;
  }
  switch (parsed.format) {
    case "rss":
    case "rdf":
      return {
        title: parsed.feed.title ?? null,
        link: parsed.feed.link ?? null,
        items: (parsed.feed.items ?? []).map((item) => ({
          title: item.title ?? null,
          link: item.link ?? null,
          content: item.content?.encoded ?? item.description ?? null,
          published: date(
            ("pubDate" in item ? item.pubDate : undefined) ??
              item.dc?.dates?.[0],
          ),
        })),
      };
    case "atom":
      return {
        title: parsed.feed.title?.value ?? null,
        link: atomLink(parsed.feed.links),
        items: (parsed.feed.entries ?? []).map((entry) => ({
          title: entry.title?.value ?? null,
          link: atomLink(entry.links),
          content: entry.content?.value ?? entry.summary?.value ?? null,
          published: date(entry.published ?? entry.updated),
        })),
      };
    case "json":
      return {
        title: parsed.feed.title ?? null,
        link: parsed.feed.home_page_url ?? null,
        items: (parsed.feed.items ?? []).map((item) => ({
          title: item.title ?? null,
          link: item.url ?? null,
          content: item.content_html ?? item.content_text ?? null,
          published: date(item.date_published),
        })),
      };
  }
}

// The page a feed or an entry is about, among links that also point at the
// feed itself, at comments and at attachments.
function atomLink(links: AtomLink[] | undefined): string | null {
  const link =
    links?.find((candidate) => candidate.rel === "alternate") ??
    links?.find((candidate) => candidate.rel == null) ??
    links?.[0];
  return link?.href ?? null;
}

function date(value: unknown): Date | null {
  if (typeof value !== "string") {
    return null;
  }
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}
