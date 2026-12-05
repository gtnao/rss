import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router";
import { routes } from "@/app/_helpers/routes";
import {
  useAppHotkeys,
  useKeyboardShortcutsEnabled,
} from "@/app/_helpers/use-app-hotkeys";
import { useArticleToggles } from "./use-article-toggles";

type Article = {
  id: string;
  url: string;
  read: boolean;
  favorite: boolean;
  readLater: boolean;
};

// The article the keys last stood on in each list, by the list's address:
// come back to from the article, the list has it marked again.
const lastSelected = new Map<string, string>();

// Works a list from the keyboard: j and k move a mark from article to
// article, and the other keys act on the marked one. Returns the id of the
// marked article, which the list shows. Only for the reader who chose to use
// the keys.
export function useListKeys(articles: Article[]): string | null {
  const { pathname, search } = useLocation();
  const place = pathname + search;
  const navigate = useNavigate();
  const enabled = useKeyboardShortcutsEnabled();
  const { toggleRead, toggleMark } = useArticleToggles();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  // After the page is drawn: the server knows nothing of it.
  useEffect(() => {
    setSelectedId(lastSelected.get(place) ?? null);
  }, [place]);
  const selected = articles.find((article) => article.id === selectedId);
  const row = (id: string) =>
    document.querySelector(`li[data-article-id="${CSS.escape(id)}"]`);

  const move = (step: 1 | -1) => {
    const index = articles.findIndex((article) => article.id === selectedId);
    // With none marked yet, the first one in view.
    const next =
      index === -1
        ? (articles.find((article) => {
            const top = row(article.id)?.getBoundingClientRect().top;
            return top != null && top >= 0;
          }) ?? articles[0])
        : articles[index + step];
    if (next == null) {
      return;
    }
    setSelectedId(next.id);
    lastSelected.set(place, next.id);
    row(next.id)?.scrollIntoView({ block: "nearest" });
  };
  const withSelected = (act: (article: Article) => void) => () => {
    if (selected != null) {
      act(selected);
    }
  };
  const open = withSelected((article) =>
    navigate(routes.articles.detail(article.id)),
  );
  useAppHotkeys([
    ["j", () => move(1)],
    ["k", () => move(-1)],
    ["o", open],
    ["Enter", open],
    ["m", withSelected(toggleRead)],
    ["s", withSelected((article) => toggleMark(article, "favorite"))],
    ["l", withSelected((article) => toggleMark(article, "readLater"))],
    [
      "v",
      withSelected((article) =>
        window.open(article.url, "_blank", "noopener,noreferrer"),
      ),
    ],
  ]);
  // No mark is shown to a reader who does not use the keys.
  return enabled ? (selected?.id ?? null) : null;
}
