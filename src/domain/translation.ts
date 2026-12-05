import { z } from "zod";

// What translates: a translation service, or one of the models.
export const translationEngines = ["google", "ai"] as const;
export type TranslationEngine = (typeof translationEngines)[number];

// What translates, given what this copy of the app can reach: the one
// chosen where it can be had, or else the other. Null when neither can.
export function resolveTranslationEngine(
  chosen: TranslationEngine,
  available: { service: boolean; ai: boolean },
): TranslationEngine | null {
  const has = (engine: TranslationEngine) =>
    engine === "google" ? available.service : available.ai;
  const other = chosen === "google" ? "ai" : "google";
  return has(chosen) ? chosen : has(other) ? other : null;
}

// What a model is told to translate pieces of an article by.
export function translationInstructions(language: string): string {
  const name =
    new Intl.DisplayNames(["en"], { type: "language" }).of(language) ??
    language;
  return [
    `You translate pieces of an article, each a fragment of HTML, into ${name}.`,
    "You are given a JSON array of pieces. Answer with their translations in the same order: one for each piece, exactly as many as given.",
    "Keep every tag and attribute as it is, and translate only the text between them. Leave code, addresses, and the names of products, projects and people as they are.",
    `Translate faithfully and naturally, as a careful translator would for a reader of ${name}: add nothing, leave nothing out, explain nothing. A piece already in ${name} is returned unchanged.`,
  ].join("\n");
}

export const translationsSchema = z.object({
  translations: z.array(z.string()),
});

// The pieces in the runs they are sent in, each within what one request
// carries.
export function segmentBatches(
  htmls: string[],
  limit: { segments: number; characters: number },
): string[][] {
  const result: string[][] = [];
  let batch: string[] = [];
  let characters = 0;
  for (const html of htmls) {
    if (
      batch.length > 0 &&
      (batch.length >= limit.segments ||
        characters + html.length > limit.characters)
    ) {
      result.push(batch);
      batch = [];
      characters = 0;
    }
    batch.push(html);
    characters += html.length;
  }
  if (batch.length > 0) {
    result.push(batch);
  }
  return result;
}
