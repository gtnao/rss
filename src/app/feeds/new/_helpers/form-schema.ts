import { z } from "zod";
import {
  feedLinkPatternLength,
  feedUrlLength,
  normalizeFeedUrl,
} from "@/domain/feed";

export type FeedFormMessages = {
  required: string;
  invalidUrl: string;
  maxLength: string;
};

export type FeedFormValues = z.input<ReturnType<typeof createFeedFormSchema>>;

// Takes its messages so that the browser (useTranslations) and the action
// (getTranslations) build the same schema.
// A switch, as the browser's form holds it or as it is sent.
const flag = z
  .union([z.boolean(), z.enum(["true", "false"])])
  .transform((value) => value === true || value === "true");

export function createFeedFormSchema(messages: FeedFormMessages) {
  return z.object({
    url: z
      .string()
      .trim()
      .min(1, messages.required)
      .max(feedUrlLength.max, messages.maxLength)
      .refine((value) => normalizeFeedUrl(value) != null, messages.invalidUrl),
    // Sent with the choice of which links of a page are its articles.
    linkPattern: z.string().max(feedLinkPatternLength.max).optional(),
    // What is done to the feed's articles without being asked for.
    autoTranslate: flag,
    autoSummarize: flag,
  });
}
