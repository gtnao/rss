import { z } from "zod";
import { segmentBatches } from "@/domain/translation";
import type { Translator } from "@/ports/translator";

type Config = { apiKey: string; timeoutMs: number };

const endpoint = "https://translation.googleapis.com/language/translate/v2";

// What one request carries. Google takes more, but answers slower for it.
const batchLimit = { segments: 100, characters: 10_000 };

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
        segmentBatches(htmls, batchLimit).map((batch) =>
          request(batch, language),
        ),
      );
      const translated: string[] = [];
      for (const result of results) {
        if (result == null) {
          return null;
        }
        translated.push(...result);
      }
      return { htmls: translated, usage: null };
    },
  };
}
