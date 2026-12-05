import { parseHTML } from "linkedom";

export type PageLink = { url: string; title: string };

// Links of a page that go to pages of one kind, told by the shape of their
// addresses: /blog/* for /blog/first-post and /blog/second-post.
export type PageLinkGroup = {
  // The address the links share, with * for each part that differs.
  pattern: string;
  links: PageLink[];
};

// A site without a feed still lists its articles on a page. What tells the
// links to them from the rest is the shape of their addresses, which outlives
// redesigns better than the page's markup does: class names change with every
// build of a modern site, the address of its blog does not.

// The groups of links on the page that could be its list of articles, the
// likeliest first.
export function pageLinkGroups(input: {
  html: string;
  url: string;
}): PageLinkGroup[] {
  const links = pageLinks(input);
  const narrow = links.map((link) => patternOf(link.url));
  // Both the patterns as they are and those joined are offered: which of
  // /blog/* and /*/* is the list cannot always be told from the page.
  const patterns = [...new Set([...narrow, ...mergedPatterns(narrow)])];
  return patterns
    .map((pattern) => ({
      pattern,
      links: withoutLabels(
        links.filter((link) => matchesPattern(link.url, pattern)),
      ),
    }))
    .filter((group) => group.links.length >= minGroupSize)
    .map((group) => ({
      group,
      score: score(group, input.url) * (isDominated(group) ? 0.5 : 1),
    }))
    .sort((a, b) => b.score - a.score)
    .map(({ group }) => group);
}

// The links on the page whose addresses have the shape of the pattern, in the
// order of the page: a list of articles has the newest first.
export function pageLinksMatching(input: {
  html: string;
  url: string;
  pattern: string;
}): PageLink[] {
  return withoutLabels(
    pageLinks(input).filter((link) => matchesPattern(link.url, input.pattern)),
  );
}

// The links without those that are labels among headlines: a list of
// articles links to its categories and years at addresses of the same shape
// (/news/security beside /news/some-announcement), and what tells them is
// that they are called by a word where the articles are called by a
// sentence. A real article with a title that short among long ones is lost
// with them.
function withoutLabels(links: PageLink[]): PageLink[] {
  const lengths = links.map((link) => link.title.length).sort((a, b) => a - b);
  const median = lengths[Math.floor(lengths.length / 2)] ?? 0;
  return links.filter(
    (link) =>
      link.title.length > labelLength.max ||
      link.title.length * labelLength.timesShorter >= median,
  );
}

const labelLength = { max: 20, timesShorter: 3 };
const minGroupSize = 3;
const titleLength = { max: 200 };

// Every link of the page that leads to another page, once, with what it is
// called. Links in the parts of a page that are the same on every page of the
// site (its navigation, header and footer) are left out.
function pageLinks(input: { html: string; url: string }): PageLink[] {
  const page = parseHTML(input.html).document;
  const own = pageAddress(input.url);
  const titles = new Map<string, string>();
  for (const anchor of page.querySelectorAll("a[href]")) {
    if (anchor.closest("nav, header, footer, aside") != null) {
      continue;
    }
    const target = URL.parse(anchor.getAttribute("href") ?? "", input.url);
    if (
      target == null ||
      (target.protocol !== "https:" && target.protocol !== "http:")
    ) {
      continue;
    }
    target.hash = "";
    if (pageAddress(target.href) === own) {
      continue;
    }
    // A card links to its article more than once: by its picture, its title,
    // a "read more". The title is the longest of what the links say.
    const title = titleOf(anchor);
    const known = titles.get(target.href);
    if (known == null || title.length > known.length) {
      titles.set(target.href, title);
    }
  }
  return [...titles]
    .filter(([, title]) => title !== "")
    .map(([url, title]) => ({ url, title }));
}

// What a link calls the page it leads to: the heading in it when it wraps a
// whole card, or else its text.
function titleOf(anchor: Element): string {
  const heading = anchor.querySelector("h1, h2, h3, h4, h5, h6");
  const text = (heading ?? anchor).textContent ?? "";
  const title = text.replace(/\s+/g, " ").trim();
  return title.length > titleLength.max ? "" : title;
}

function pageAddress(url: string): string {
  const parsed = URL.parse(url);
  return parsed == null
    ? url
    : `${parsed.origin}${parsed.pathname.replace(/\/$/, "")}`;
}

// The shape of an address: its site and path, with * for the last part and
// for every part that names one page among many (a number, a date, a long
// name). The query is not part of it.
function patternOf(url: string): string {
  const parsed = new URL(url);
  const parts = parsed.pathname.split("/").filter((part) => part !== "");
  const shaped = parts.map((part, index) =>
    index === parts.length - 1 || isVariable(part) ? "*" : part,
  );
  return `${parsed.origin}/${shaped.join("/")}`;
}

function isVariable(part: string): boolean {
  return /\d/.test(part) || part.length > 24 || part.includes("%");
}

// Whether the address has the shape of the pattern: the same site, as many
// parts, and the same part wherever the pattern names one.
function matchesPattern(url: string, pattern: string): boolean {
  const [origin, parts] = shapeOf(url);
  const [patternOrigin, patternParts] = shapeOf(pattern);
  return (
    origin === patternOrigin &&
    parts.length === patternParts.length &&
    patternParts.every((part, index) => part === "*" || part === parts[index])
  );
}

function shapeOf(url: string): [string, string[]] {
  // A * is not read as part of an address everywhere.
  const parsed = new URL(url.replaceAll("*", "%2A"));
  return [
    parsed.origin,
    parsed.pathname
      .split("/")
      .filter((part) => part !== "")
      .map((part) => (part === "%2A" ? "*" : part)),
  ];
}

// The patterns with those joined that differ in one part which names an
// author or a year, not a section of the site: /s/alice/* and /s/bob/* are
// /s/*/*, while /blog/* and /changelog/* stay apart. What tells the two is
// how many links each value has: a site has few sections with many pages
// each, and many authors with few.
function mergedPatterns(patterns: string[]): string[] {
  const counts = new Map<string, number>();
  for (const pattern of patterns) {
    counts.set(pattern, (counts.get(pattern) ?? 0) + 1);
  }
  let merged = [...counts.keys()];
  for (;;) {
    const joined = joinOnce(merged, counts);
    if (joined == null) {
      // The widest first: an address is put in the first it has the shape of.
      return merged.sort((a, b) => b.split("*").length - a.split("*").length);
    }
    merged = joined;
  }
}

const minJoinedValues = 3;
const maxLinksOfJoinedValue = 2;

function joinOnce(
  patterns: string[],
  counts: Map<string, number>,
): string[] | null {
  const siblings = new Map<string, string[]>();
  for (const pattern of patterns) {
    const [origin, parts] = shapeOf(pattern);
    // The last part is a * already.
    for (let index = 0; index < parts.length - 1; index++) {
      if (parts[index] === "*") {
        continue;
      }
      const wider = `${origin}/${parts.map((part, at) => (at === index ? "*" : part)).join("/")}`;
      siblings.set(wider, [...(siblings.get(wider) ?? []), pattern]);
    }
  }
  for (const [wider, joined] of siblings) {
    const sizes = joined
      .map((pattern) => counts.get(pattern) ?? 0)
      .sort((a, b) => a - b);
    const median = sizes[Math.floor(sizes.length / 2)] ?? 0;
    if (joined.length >= minJoinedValues && median <= maxLinksOfJoinedValue) {
      counts.set(
        wider,
        (counts.get(wider) ?? 0) + sizes.reduce((sum, size) => sum + size, 0),
      );
      return [
        ...patterns.filter(
          (pattern) => !joined.includes(pattern) && pattern !== wider,
        ),
        wider,
      ];
    }
  }
  return null;
}

// Whether most of a joined group's links have one narrower shape, which is
// then the likelier list: /now/* within /*/*.
function isDominated(group: PageLinkGroup): boolean {
  const counts = new Map<string, number>();
  for (const link of group.links) {
    const narrow = patternOf(link.url);
    counts.set(narrow, (counts.get(narrow) ?? 0) + 1);
  }
  return (
    !counts.has(group.pattern) &&
    Math.max(...counts.values()) > group.links.length / 2
  );
}

// How likely the group is the page's list of articles. Many links with
// titles the length of headlines, under the page's own address, score high.
function score(group: PageLinkGroup, pageUrl: string): number {
  const lengths = group.links
    .map((link) => link.title.length)
    .sort((a, b) => a - b);
  const median = lengths[Math.floor(lengths.length / 2)] ?? 0;
  // A headline, not a word or two of navigation.
  const headline = Math.min(median, 40) / 40;
  const page = new URL(pageUrl);
  const pattern = new URL(group.pattern.replaceAll("*", "x"));
  const sameSite = pattern.origin === page.origin ? 1 : 0.5;
  // A list of articles links to pages below itself: /blog to /blog/*.
  const below = pattern.pathname.startsWith(
    `${page.pathname.replace(/\/$/, "")}/`,
  )
    ? 1.5
    : 1;
  // The site's top-level pages (/about, /pricing) are not articles.
  const depth = pattern.pathname.split("/").filter(Boolean).length;
  const deep = depth >= 2 ? 1 : 0.4;
  return Math.min(group.links.length, 30) * headline * sameSite * below * deep;
}
