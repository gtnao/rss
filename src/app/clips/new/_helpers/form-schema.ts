import { z } from "zod";
import { articleUrlLength, normalizeArticleUrl } from "@/domain/article";

export type ClipFormMessages = {
  required: string;
  invalidUrl: string;
  maxLength: string;
};

export type ClipFormValues = z.input<ReturnType<typeof createClipFormSchema>>;

// Takes its messages so that the browser (useTranslations) and the action
// (getTranslations) build the same schema.
export function createClipFormSchema(messages: ClipFormMessages) {
  return z.object({
    url: z
      .string()
      .trim()
      .min(1, messages.required)
      .max(articleUrlLength.max, messages.maxLength)
      .refine(
        (value) => normalizeArticleUrl(value) != null,
        messages.invalidUrl,
      ),
  });
}
