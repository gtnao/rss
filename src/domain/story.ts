// For how many days an article is still matched with the new ones: a story
// is told within days.
export const storyWindowDays = 3;

// How close two articles must be to tell the same story, of -1 to 1. As
// measured with the model asked: two tellings of one story in one language
// come to 0.70 and over, articles merely on the same subject to 0.65 and
// under. A story told in two languages (about 0.6) is not told from those,
// and is left apart.
export const storyThreshold = 0.68;

// What an article is matched by: its title and how it opens.
export function storyText(article: {
  title: string;
  excerpt: string | null;
}): string {
  return `${article.title}\n${(article.excerpt ?? "").replace(/\s+/g, " ").slice(0, 300)}`;
}

// The numbers as kept: each cut to a byte, the largest filling it, which
// keeps how close two sets of them are.
export function encodeVector(values: number[]): string {
  const largest = values.reduce(
    (max, value) => Math.max(max, Math.abs(value)),
    0,
  );
  const bytes = new Uint8Array(
    Int8Array.from(values, (value) =>
      largest === 0 ? 0 : Math.round((value / largest) * 127),
    ).buffer,
  );
  let binary = "";
  for (const byte of bytes) {
    binary += String.fromCharCode(byte);
  }
  return btoa(binary);
}

export function decodeVector(encoded: string): Int8Array {
  const binary = atob(encoded);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index);
  }
  return new Int8Array(bytes.buffer);
}

// How close two sets of numbers are: 1 for the same direction.
export function cosine(one: Int8Array, other: Int8Array): number {
  let dot = 0;
  let oneSquared = 0;
  let otherSquared = 0;
  const length = Math.min(one.length, other.length);
  for (let index = 0; index < length; index += 1) {
    const a = one[index] ?? 0;
    const b = other[index] ?? 0;
    dot += a * b;
    oneSquared += a * a;
    otherSquared += b * b;
  }
  return oneSquared === 0 || otherSquared === 0
    ? 0
    : dot / Math.sqrt(oneSquared * otherSquared);
}
