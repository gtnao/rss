// How many words the reader can mute, and how long each can be.
export const mutedKeywordLimit = { count: 50, length: 80 };
// How long what the reader writes of what they do not want can be.
export const mutedTopicsLength = { max: 500 };

// Whether an article is one the reader muted: its title or what its feed
// says of it has one of the words, whatever the case of the letters.
export function isMuted(
  article: { title: string; content: string | null },
  keywords: string[],
): boolean {
  const text = `${article.title}\n${article.content ?? ""}`.toLowerCase();
  return keywords.some(
    (keyword) => keyword !== "" && text.includes(keyword.toLowerCase()),
  );
}
