import { z } from "zod";
import type { ModelSource } from "@/ports/model-source";

type Config = { apiKey: string; timeoutMs: number };

const responseSchema = z.object({
  data: z.array(z.object({ id: z.string(), created: z.number() })),
});

// The models that write text in answer to text: the GPT and o families,
// without those made for sound, pictures, search or embedding.
const textModel = /^(gpt-|o\d)/;
const otherPurpose =
  /audio|realtime|image|tts|transcribe|embedding|moderation|instruct|search|codex|computer-use/;

export function createOpenAIModelSource(config: Config): ModelSource {
  return {
    async list() {
      try {
        const response = await fetch("https://api.openai.com/v1/models", {
          headers: { Authorization: `Bearer ${config.apiKey}` },
          signal: AbortSignal.timeout(config.timeoutMs),
        });
        if (!response.ok) {
          return [];
        }
        const { data } = responseSchema.parse(await response.json());
        return data
          .filter(({ id }) => textModel.test(id) && !otherPurpose.test(id))
          .sort((one, other) => other.created - one.created)
          .map(({ id }) => id);
      } catch (error) {
        console.error("openai models", error);
        return [];
      }
    },
  };
}
