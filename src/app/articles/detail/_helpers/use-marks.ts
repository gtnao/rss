import { useEffect, useRef } from "react";
import { useFetcher } from "react-router";
import {
  type ArticleMark,
  noteMarked,
  noteRead,
  useArticleMarks,
} from "@/app/_helpers/article-marks";

// A mark on the article, shown as set from the click, before the server has
// answered.
export function useMark(articleId: string, mark: ArticleMark, marked: boolean) {
  const fetcher = useFetcher();
  const pending = fetcher.formData?.get("marked");
  return {
    on: pending == null ? marked : pending === "true",
    set: (on: boolean) => {
      // For the lists already loaded, which are come back to as they were.
      noteMarked(articleId, mark, on);
      void fetcher.submit(
        { intent: "mark", mark, marked: String(on) },
        { method: "post" },
      );
    },
  };
}

// Whether the article is read. Opening its page reads it, once for each time
// the page is come to, and it can be marked unread again while there.
export function useRead(article: { id: string; read: boolean }) {
  const { isRead } = useArticleMarks();
  const { submit } = useFetcher();
  const opened = useRef<string | null>(null);
  useEffect(() => {
    if (opened.current === article.id) {
      return;
    }
    opened.current = article.id;
    noteRead([article.id], true);
    void submit({ intent: "open" }, { method: "post" });
  }, [article.id, submit]);
  return {
    on: isRead(article),
    set: (on: boolean) => {
      noteRead([article.id], on);
      void submit({ intent: "read", read: String(on) }, { method: "post" });
    },
  };
}
