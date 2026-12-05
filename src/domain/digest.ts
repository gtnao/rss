// As many articles as one digest is written from.
export const digestArticleLimit = 80;
// The hours of the day a digest can be set to be written from.
export const digestHourRange = { min: 0, max: 23, step: 1 };

export type DigestArticle = {
  id: string;
  title: string;
  feed: string | null;
  // What is known of what it says: its summary, or what its feed says.
  excerpt: string | null;
};

// Where a digest's links lead: the article's page in the app.
export function digestLink(articleId: string): string {
  return `/articles/${articleId}`;
}

// How the model is told to write a digest, the same whoever is asked.
export function digestInstructions(languageName: string): string {
  return [
    "You write the daily digest of a feed reader: what the reader's feeds brought since yesterday, told in brief so that they know what happened and what to open.",
    `Write in ${languageName}, whatever language the articles are in.`,
    "Open with two or three sentences on what stands out today. Then three to six short sections, each a Markdown heading (##) naming a theme, with a list of its notable articles: one sentence each on what the article says, with its specifics.",
    "Put what suits the reader's interests first, where those are given. Articles that tell the same story go in one item. Leave out what is of little note: not every article has to appear.",
    "Link every article you mention with a Markdown link, using exactly the link given for it, with the title (translated if need be) as its text. Never invent a link.",
    "Say only what the articles' titles and descriptions say. No preamble, no closing remark.",
  ].join("\n");
}

export function digestPrompt(input: {
  interests: string | null;
  articles: DigestArticle[];
}): string {
  return [
    ...(input.interests == null
      ? []
      : [`# The reader's interests\n\n${input.interests}`]),
    `# Articles\n\n${input.articles
      .map(
        (article) =>
          `- [${article.title.replace(/[[\]]/g, " ")}](${digestLink(article.id)})${article.feed == null ? "" : ` (${article.feed})`}${article.excerpt == null ? "" : `: ${article.excerpt.replace(/\s+/g, " ").slice(0, 300)}`}`,
      )
      .join("\n")}`,
  ].join("\n\n");
}

// The digest with the links that lead to none of the articles taken out:
// their text stays.
export function withKnownLinks(markdown: string, articleIds: string[]): string {
  const known = new Set(articleIds.map(digestLink));
  return markdown.replace(/\[([^\]]*)\]\(([^)\s]*)\)/g, (whole, text, href) =>
    known.has(href) ? whole : text,
  );
}

// The hour of the day it is, of 0 to 23, in the time zone.
export function hourIn(now: Date, timeZone: string): number {
  return (
    Number(
      new Intl.DateTimeFormat("en-GB", {
        timeZone,
        hour: "2-digit",
        hourCycle: "h23",
      }).format(now),
    ) % 24
  );
}
