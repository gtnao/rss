import { useIntersection } from "@mantine/hooks";
import { useEffect, useState } from "react";
import { useFetcher, useLocation } from "react-router";
import { nextPageHref } from "@/app/_helpers/routes";
import type { ArticlePage } from "@/queries/article";

// The pages loaded after the first, by the history entry they were loaded
// in, so that coming back to a list finds it as long as it was left and the
// browser can scroll back to where it was.
const loadedPages = new Map<string, ArticlePage[]>();

// The list a page shows, growing by a page each time its end comes near. The
// route's loader gives the first page, and the page after a cursor when asked
// with one, both under `page`.
type PagedArticles = {
  articles: ArticlePage["articles"];
  hasMore: boolean;
  // For the element at the end of the list, which loads the next page as it
  // comes near.
  end: (element: HTMLElement | null) => void;
};

export function usePagedArticles(first: ArticlePage): PagedArticles {
  const location = useLocation();
  const fetcher = useFetcher<{ page: ArticlePage }>();
  const [pages, setPages] = useState(() => loadedPages.get(location.key) ?? []);
  const loaded = fetcher.data?.page;
  useEffect(() => {
    if (loaded != null) {
      setPages((current) =>
        current.includes(loaded) ? current : [...current, loaded],
      );
    }
  }, [loaded]);
  useEffect(() => {
    loadedPages.set(location.key, pages);
  }, [location.key, pages]);

  const nextCursor = (pages.at(-1) ?? first).nextCursor;
  const { ref, entry } = useIntersection({ rootMargin: "800px" });
  const near = entry?.isIntersecting ?? false;
  const idle = fetcher.state === "idle";
  const { load } = fetcher;
  useEffect(() => {
    if (near && idle && nextCursor != null) {
      void load(nextPageHref(location.pathname, nextCursor));
    }
  }, [near, idle, nextCursor, load, location.pathname]);

  // An article that moved between two loads is shown once.
  const seen = new Set<string>();
  const articles = [first, ...pages]
    .flatMap((page) => page.articles)
    .filter((article) => !seen.has(article.id) && seen.add(article.id));
  return {
    articles,
    hasMore: nextCursor != null,
    end: ref as PagedArticles["end"],
  };
}
