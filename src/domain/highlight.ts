// How long a marked passage, and a comment on one, can be.
export const highlightTextLength = { max: 2_000 };
export const highlightCommentLength = { max: 2_000 };

export type HighlightedArticle = {
  title: string;
  url: string;
  highlights: { text: string; comments: { text: string }[] }[];
};

// The highlights as Markdown, to be kept elsewhere: each article under its
// title, its passages as quotations with the comments on them below.
export function highlightsMarkdown(articles: HighlightedArticle[]): string {
  return articles
    .map((article) =>
      [
        `## [${article.title.replace(/[[\]]/g, " ")}](${article.url})`,
        ...article.highlights.map((highlight) =>
          [
            ...(highlight.text === ""
              ? []
              : [
                  highlight.text
                    .split("\n")
                    .map((line) => `> ${line}`)
                    .join("\n"),
                ]),
            ...highlight.comments.map((comment) => comment.text),
          ].join("\n\n"),
        ),
      ].join("\n\n"),
    )
    .join("\n\n");
}
