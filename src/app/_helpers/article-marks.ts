import { useSyncExternalStore } from "react";

export type ArticleMark = "favorite" | "readLater";

// What this browser knows of articles before the lists it has loaded do: a
// list keeps the pages it loaded, and an article opened, scrolled past or
// marked since is as it was left, whatever they say.
const reads = new Map<string, boolean>();
const marks = new Map<string, boolean>();
// Counts the times every article was marked read at once, after which a list
// has to be loaded again from the start.
let generation = 0;
let snapshot = { reads, marks, generation };
const listeners = new Set<() => void>();

function changed() {
  snapshot = { reads, marks, generation };
  for (const listener of listeners) {
    listener();
  }
}

export function noteRead(articleIds: string[], read: boolean) {
  for (const id of articleIds) {
    reads.set(id, read);
  }
  changed();
}

export function noteMarked(articleId: string, mark: ArticleMark, on: boolean) {
  marks.set(markKey(articleId, mark), on);
  changed();
}

export function noteAllRead() {
  reads.clear();
  generation += 1;
  changed();
}

function markKey(articleId: string, mark: ArticleMark): string {
  return `${articleId}:${mark}`;
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

const serverSnapshot = snapshot;

export function useArticleMarks() {
  const current = useSyncExternalStore(
    subscribe,
    () => snapshot,
    () => serverSnapshot,
  );
  return {
    // Whether the article is read, given what the server said of it.
    isRead: (article: { id: string; read: boolean }) =>
      current.reads.get(article.id) ?? article.read,
    // Whether it carries the mark, given what the server said of it.
    isMarked: (
      article: { id: string; favorite: boolean; readLater: boolean },
      mark: ArticleMark,
    ) => current.marks.get(markKey(article.id, mark)) ?? article[mark],
    generation: current.generation,
  };
}
