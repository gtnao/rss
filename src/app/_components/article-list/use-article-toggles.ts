import { useSubmit } from "react-router";
import {
  type ArticleMark,
  noteMarked,
  noteRead,
  useArticleMarks,
} from "@/app/_helpers/article-marks";
import { routes } from "@/app/_helpers/routes";

type Article = {
  id: string;
  read: boolean;
  favorite: boolean;
  readLater: boolean;
};

// Changes an article's marks from a list, without opening it. Each on a
// request of its own, so that one does not cancel another, and shown as done
// at once: the lists loaded keep what they were told.
export function useArticleToggles() {
  const { isRead, isMarked } = useArticleMarks();
  const submit = useSubmit();
  const send = (articleId: string, fields: Record<string, string>) =>
    void submit(fields, {
      method: "post",
      action: routes.articles.detail(articleId),
      navigate: false,
    });
  return {
    toggleRead(article: Article) {
      const read = !isRead(article);
      noteRead([article.id], read);
      send(article.id, { intent: "read", read: String(read) });
    },
    toggleMark(article: Article, mark: ArticleMark) {
      const on = !isMarked(article, mark);
      noteMarked(article.id, mark, on);
      send(article.id, { intent: "mark", mark, marked: String(on) });
    },
  };
}
