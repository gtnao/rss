// Something that puts text into another language.
export interface Translator {
  // Pieces of HTML, translated in the order given with their markup kept.
  // Null when the translation could not be had.
  translate(args: {
    htmls: string[];
    // As in BCP 47: ja, en.
    language: string;
  }): Promise<string[] | null>;
}
