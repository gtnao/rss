import { z } from "zod";
import { feedNameLength } from "@/domain/feed";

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
  z.object({ intent: z.literal("delete") }),
]);
