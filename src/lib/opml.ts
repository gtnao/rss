import { generateOpml, parseOpml } from "feedsmith";

// A feed as a list of subscriptions (OPML) names it.
export type Subscription = {
  title: string;
  url: string;
  siteUrl: string | null;
  // The name of the folder it is kept in.
  folder: string | null;
  // Set for a page followed in place of a feed (see the feed model): not
  // part of OPML, and understood only by this app.
  linkPattern: string | null;
};

const extraOutlineAttributes = ["linkPattern"] as const;

// The subscriptions a list names, or null when it is not such a list. Feeds
// nested deeper than one folder are put in the outermost one.
export function parseSubscriptions(xml: string): Subscription[] | null {
  let document: ReturnType<typeof parse>;
  try {
    document = parse(xml);
  } catch {
    return null;
  }
  const found: Subscription[] = [];
  const walk = (
    outlines: NonNullable<NonNullable<typeof document.body>["outlines"]>,
    folder: string | null,
  ) => {
    for (const outline of outlines) {
      const name = (outline.title ?? outline.text ?? "").trim();
      if (outline.xmlUrl != null && outline.xmlUrl.trim() !== "") {
        found.push({
          title: name,
          url: outline.xmlUrl.trim(),
          siteUrl: outline.htmlUrl?.trim() || null,
          folder,
          linkPattern:
            typeof outline.linkPattern === "string"
              ? outline.linkPattern.trim() || null
              : null,
        });
      }
      if (outline.outlines != null) {
        walk(outline.outlines, folder ?? (name === "" ? null : name));
      }
    }
  };
  walk(document.body?.outlines ?? [], null);
  return found;
}

function parse(xml: string) {
  return parseOpml(xml, { extraOutlineAttributes });
}

// The subscriptions as a list other readers take.
export function generateSubscriptions(input: {
  title: string;
  subscriptions: Subscription[];
}): string {
  const outline = (each: Subscription) => ({
    text: each.title,
    title: each.title,
    type: "rss",
    xmlUrl: each.url,
    ...(each.siteUrl == null ? {} : { htmlUrl: each.siteUrl }),
    ...(each.linkPattern == null ? {} : { linkPattern: each.linkPattern }),
  });
  const folders = [
    ...new Set(input.subscriptions.flatMap((each) => each.folder ?? [])),
  ];
  return generateOpml(
    {
      head: { title: input.title },
      body: {
        outlines: [
          ...folders.map((folder) => ({
            text: folder,
            title: folder,
            outlines: input.subscriptions
              .filter((each) => each.folder === folder)
              .map(outline),
          })),
          ...input.subscriptions
            .filter((each) => each.folder == null)
            .map(outline),
        ],
      },
    },
    { extraOutlineAttributes },
  );
}
