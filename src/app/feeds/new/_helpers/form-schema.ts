import { z } from "zod";
import { feedUrlLength, normalizeFeedUrl } from "@/domain/feed";

export type FeedFormMessages = {
  required: string;
  invalidUrl: string;
  maxLength: string;
};

export type FeedFormValues = z.input<ReturnType<typeof createFeedFormSchema>>;

// Takes its messages so that the browser (useTranslations) and the action
// (getTranslations) build the same schema.
export function createFeedFormSchema(messages: FeedFormMessages) {
  return z.object({
    url: z
      .string()
      .trim()
      .min(1, messages.required)
      .max(feedUrlLength.max, messages.maxLength)
      .refine((value) => normalizeFeedUrl(value) != null, messages.invalidUrl),
  });
}
