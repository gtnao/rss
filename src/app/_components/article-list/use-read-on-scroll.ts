import { useEffect, useRef } from "react";
import { useFetcher } from "react-router";
import { noteRead } from "@/app/_helpers/article-marks";
import { routes } from "@/app/_helpers/routes";

// How long the articles scrolled past are gathered before they are sent.
const gatherMs = 800;

// Marks the unread articles of a list read as they are scrolled past its
// top. The rows name their article in data-article-id, and those already
// read carry data-read.
export function useReadOnScroll(enabled: boolean, rowCount: number) {
  const list = useRef<HTMLUListElement>(null);
  const { submit } = useFetcher();
  const observer = useRef<IntersectionObserver | null>(null);

  useEffect(() => {
    if (!enabled) {
      return;
    }
    const gathered = new Set<string>();
    let timer: ReturnType<typeof setTimeout> | undefined;
    const send = () => {
      timer = undefined;
      if (gathered.size === 0) {
        return;
      }
      const articleIds = [...gathered];
      gathered.clear();
      noteRead(articleIds, true);
      void submit(
        { intent: "scrolled", articleIds: articleIds.join(",") },
        { method: "post", action: routes.articles.reads },
      );
    };
    observer.current = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        const row = entry.target as HTMLElement;
        const id = row.dataset.articleId;
        // Gone from view by its top edge, not yet to come by its bottom.
        const past =
          !entry.isIntersecting && entry.boundingClientRect.bottom <= 0;
        if (past && id != null && row.dataset.read == null) {
          gathered.add(id);
        }
      }
      if (gathered.size > 0 && timer == null) {
        timer = setTimeout(send, gatherMs);
      }
    });
    return () => {
      observer.current?.disconnect();
      observer.current = null;
      clearTimeout(timer);
      send();
    };
  }, [enabled, submit]);

  // biome-ignore lint/correctness/useExhaustiveDependencies: rowCount is what tells that rows were added.
  useEffect(() => {
    for (const row of list.current?.children ?? []) {
      observer.current?.observe(row);
    }
  }, [enabled, rowCount]);

  return list;
}
