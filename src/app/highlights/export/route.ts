import { highlightsMarkdown } from "@/domain/highlight";
import { getPrisma } from "@/prisma/client";
import { listHighlightedArticles } from "@/queries/highlight";

// The highlights and notes as a Markdown file.
export async function loader() {
  const articles = await listHighlightedArticles(getPrisma());
  return new Response(`${highlightsMarkdown(articles)}\n`, {
    headers: {
      "content-type": "text/markdown; charset=utf-8",
      "content-disposition": 'attachment; filename="highlights.md"',
    },
  });
}
