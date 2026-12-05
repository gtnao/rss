import { data } from "react-router";
import { z } from "zod";
import { highlightNoteLength, highlightTextLength } from "@/domain/highlight";
import { addHighlight } from "@/usecases/highlight/add";
import { annotateHighlight } from "@/usecases/highlight/annotate";
import { removeHighlight } from "@/usecases/highlight/remove";
import type { Route } from "./+types/route";

const actionSchema = z.discriminatedUnion("intent", [
  z.object({
    intent: z.literal("add"),
    // Empty for a note on the article as a whole.
    text: z.string().max(highlightTextLength.max),
    note: z.string().max(highlightNoteLength.max).default(""),
  }),
  z.object({
    intent: z.literal("annotate"),
    highlightId: z.uuid(),
    note: z.string().max(highlightNoteLength.max),
  }),
  z.object({ intent: z.literal("remove"), highlightId: z.uuid() }),
]);

// Marks passages of an article, notes things of them, and removes them.
export async function action({ params, request }: Route.ActionArgs) {
  const parsed = actionSchema.safeParse(
    Object.fromEntries(await request.formData()),
  );
  if (!parsed.success) {
    throw data(null, { status: 400 });
  }
  const input = parsed.data;
  const result =
    input.intent === "add"
      ? await addHighlight({
          input: {
            articleId: params.articleId,
            text: input.text,
            note: input.note,
          },
        })
      : input.intent === "annotate"
        ? await annotateHighlight({
            input: { highlightId: input.highlightId, note: input.note },
          })
        : await removeHighlight({ input: { highlightId: input.highlightId } });
  if (!result.ok && result.failure.kind === "notFound") {
    throw data(null, { status: 404 });
  }
  return { ok: result.ok };
}
