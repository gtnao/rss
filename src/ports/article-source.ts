export type ArticleSourceResult =
  | {
      ok: true;
      markdown: string;
      imageUrl: string | null;
      // A player that shows the page's content in place, for the pages of
      // services that offer one. aspectRatio is width over height.
      embed: { url: string; aspectRatio: number | null } | null;
      // What the page says of itself.
      title: string | null;
      excerpt: string | null;
      publishedAt: Date | null;
    }
  | { ok: false; reason: "unreachable" | "unreadable" };

// Where an article's own page is read from.
export interface ArticleSource {
  fetch(args: { url: string }): Promise<ArticleSourceResult>;
}
