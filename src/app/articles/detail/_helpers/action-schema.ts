import { z } from "zod";

// What the article page asks of its action.
export const actionSchema = z.discriminatedUnion("intent", [
  z.object({
    intent: z.literal("mark"),
    mark: z.enum(["favorite", "readLater"]),
    marked: z.enum(["true", "false"]).transform((value) => value === "true"),
  }),
  // The page was opened.
  z.object({ intent: z.literal("open") }),
  z.object({
    intent: z.literal("read"),
    read: z.enum(["true", "false"]).transform((value) => value === "true"),
  }),
  z.object({
    intent: z.literal("clip"),
    clipped: z.enum(["true", "false"]).transform((value) => value === "true"),
  }),
  z.object({ intent: z.literal("translate") }),
  z.object({ intent: z.literal("summarize") }),
]);
