import { useSyncExternalStore } from "react";

// What this browser knows of articles read and unread before the lists it
// has loaded do: a list keeps the pages it loaded, and an article opened or
// scrolled past since is read whatever they say.
const marks = new Map<string, boolean>();
// Counts the times every article was marked at once, after which a list has
// to be loaded again from the start.
let generation = 0;
let snapshot = { marks, generation };
const listeners = new Set<() => void>();

function changed() {
  snapshot = { marks, generation };
  for (const listener of listeners) {
    listener();
  }
}

export function noteRead(articleIds: string[], read: boolean) {
  for (const id of articleIds) {
    marks.set(id, read);
  }
  changed();
}

export function noteAllMarked() {
  marks.clear();
  generation += 1;
  changed();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

const serverSnapshot = snapshot;

export function useReadMarks() {
  const current = useSyncExternalStore(
    subscribe,
    () => snapshot,
    () => serverSnapshot,
  );
  return {
    // Whether the article is read, given what the server said of it.
    isRead: (article: { id: string; read: boolean }) =>
      current.marks.get(article.id) ?? article.read,
    generation: current.generation,
  };
}
