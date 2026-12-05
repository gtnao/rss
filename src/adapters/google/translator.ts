import { z } from "zod";
import type { Translator } from "@/ports/translator";

type Config = { apiKey: string; timeoutMs: number };

const endpoint = "https://translation.googleapis.com/language/translate/v2";

// What one request carries. Google takes more, but answers slower for it.
const maxSegments = 100;
const maxCharacters = 10_000;

const responseSchema = z.object({
  data: z.object({
    translations: z.array(z.object({ translatedText: z.string() })),
  }),
});

export function createGoogleTranslator(config: Config): Translator {
  async function request(htmls: string[], language: string) {
    try {
      const response = await fetch(endpoint, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-goog-api-key": config.apiKey,
        },
        body: JSON.stringify({ q: htmls, target: language, format: "html" }),
        signal: AbortSignal.timeout(config.timeoutMs),
      });
      if (!response.ok) {
        console.error("google translate", response.status);
        return null;
      }
      const parsed = responseSchema.safeParse(await response.json());
      if (
        !parsed.success ||
        parsed.data.data.translations.length !== htmls.length
      ) {
        return null;
      }
      return parsed.data.data.translations.map((item) => item.translatedText);
    } catch (error) {
      console.error("google translate", error);
      return null;
    }
  }
  return {
    async translate({ htmls, language }) {
      const results = await Promise.all(
        batches(htmls).map((batch) => request(batch, language)),
      );
      const translated: string[] = [];
      for (const result of results) {
        if (result == null) {
          return null;
        }
        translated.push(...result);
      }
      return translated;
    },
  };
}

function batches(htmls: string[]): string[][] {
  const result: string[][] = [];
  let batch: string[] = [];
  let characters = 0;
  for (const html of htmls) {
    if (
      batch.length > 0 &&
      (batch.length >= maxSegments || characters + html.length > maxCharacters)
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
