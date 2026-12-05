export type ArticleSourceResult =
  | { ok: true; markdown: string; imageUrl: string | null }
  | { ok: false; reason: "unreachable" | "unreadable" };

// Where an article's own page is read from.
export interface ArticleSource {
  fetch(args: { url: string }): Promise<ArticleSourceResult>;
}
