// Something that turns texts into numbers that are close for texts about
// the same thing, in whatever language.
export interface TextEmbedder {
  // One set of numbers for each text, in order. Null when it cannot be
  // asked.
  embed(args: { texts: string[] }): Promise<number[][] | null>;
}
