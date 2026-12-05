import { XMLParser } from "fast-xml-parser";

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

type Node = Record<string, unknown>;

const parser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: "@_",
  // Without this, numeric references such as &#x3042; are left as written.
  htmlEntities: true,
  isArray: (name) => name === "item" || name === "entry" || name === "link",
});

// Reads RSS 2.0, RSS 1.0 (RDF) and Atom. Returns null for anything else.
export function parseFeed(xml: string): ParsedFeed | null {
  let document: Node;
  try {
    document = parser.parse(xml);
  } catch {
    return null;
  }
  const rss = child(document, "rss");
  if (rss != null) {
    const channel = child(rss, "channel");
    return channel == null ? null : rssFeed(channel, children(channel, "item"));
  }
  const rdf = child(document, "rdf:RDF");
  if (rdf != null) {
    const channel = child(rdf, "channel");
    return channel == null ? null : rssFeed(channel, children(rdf, "item"));
  }
  const atom = child(document, "feed");
  if (atom != null) {
    return {
      title: text(atom.title),
      link: atomLink(atom),
      items: children(atom, "entry").map((entry) => ({
        title: text(entry.title),
        link: atomLink(entry),
        content: text(entry.content) ?? text(entry.summary),
        published: date(entry.published) ?? date(entry.updated),
      })),
    };
  }
  return null;
}

function rssFeed(channel: Node, items: Node[]): ParsedFeed {
  return {
    title: text(channel.title),
    link: rssLink(channel),
    items: items.map((item) => ({
      title: text(item.title),
      link: rssLink(item),
      content: text(item["content:encoded"]) ?? text(item.description),
      published: date(item.pubDate) ?? date(item["dc:date"]),
    })),
  };
}

// A channel can hold an <atom:link> beside its own <link>, and only the
// latter has text.
function rssLink(node: Node): string | null {
  for (const link of list(node.link)) {
    const value = text(link);
    if (value != null) {
      return value;
    }
  }
  return null;
}

function atomLink(node: Node): string | null {
  const links = list(node.link).filter(isNode);
  const link =
    links.find((candidate) => candidate["@_rel"] === "alternate") ??
    links.find((candidate) => candidate["@_rel"] == null) ??
    links[0];
  return link == null ? null : text(link["@_href"]);
}

function child(node: Node, name: string): Node | null {
  const value = node[name];
  return isNode(value) ? value : null;
}

function children(node: Node, name: string): Node[] {
  return list(node[name]).filter(isNode);
}

function list(value: unknown): unknown[] {
  if (value == null) {
    return [];
  }
  return Array.isArray(value) ? value : [value];
}

function isNode(value: unknown): value is Node {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function text(value: unknown): string | null {
  if (typeof value === "string") {
    return value.trim() === "" ? null : value.trim();
  }
  if (typeof value === "number") {
    return String(value);
  }
  return isNode(value) ? text(value["#text"]) : null;
}

function date(value: unknown): Date | null {
  const string = text(value);
  if (string == null) {
    return null;
  }
  const parsed = new Date(string);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}
