import { z } from "zod";
import { feedNameLength } from "@/domain/feed";
import { feedIntervals } from "@/domain/feed-schedule";

// What the feed page asks of its action.
export const actionSchema = z.discriminatedUnion("intent", [
  z.object({
    intent: z.literal("refresh"),
    // Present to take older entries instead of the newest.
    older: z.literal("true").optional(),
  }),
  z.object({
    intent: z.literal("rename"),
    // Empty gives the feed back its own title.
    name: z.string().trim().max(feedNameLength.max),
  }),
  z.object({
    intent: z.literal("pause"),
    paused: z.enum(["true", "false"]).transform((value) => value === "true"),
  }),
  z.object({
    intent: z.literal("move"),
    // Empty takes the feed out of its folder.
    folderId: z.union([z.uuid(), z.literal("")]),
  }),
  z.object({
    // Whether the feed's articles have the thing done as they arrive.
    intent: z.literal("automate"),
    kind: z.enum(["translate", "summarize"]),
    on: z.enum(["true", "false"]).transform((value) => value === "true"),
  }),
  z.object({
    // Has the thing done to the articles the feed already holds.
    intent: z.literal("catchUp"),
    kind: z.enum(["translate", "summarize"]),
  }),
  z.object({
    // How often the feed is fetched. Empty follows the setting for all.
    intent: z.literal("schedule"),
    intervalMinutes: z
      .union([z.literal(""), z.coerce.number().int()])
      .transform((value) => (value === "" ? null : value))
      .refine(
        (value) =>
          value == null || feedIntervals.some((interval) => interval === value),
      ),
  }),
  z.object({ intent: z.literal("delete") }),
]);
