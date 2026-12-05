import { data } from "react-router";
import { z } from "zod";
import {
  highlightCommentLength,
  highlightTextLength,
} from "@/domain/highlight";
import { addHighlight } from "@/usecases/highlight/add";
import { removeHighlight } from "@/usecases/highlight/remove";
import { addHighlightComment } from "@/usecases/highlight-comment/add";
import { removeHighlightComment } from "@/usecases/highlight-comment/remove";
import type { Route } from "./+types/route";

const actionSchema = z.discriminatedUnion("intent", [
  z.object({
    intent: z.literal("add"),
    text: z.string().min(1).max(highlightTextLength.max),
  }),
  z.object({ intent: z.literal("remove"), highlightId: z.uuid() }),
  z.object({
    intent: z.literal("comment"),
    highlightId: z.uuid(),
    text: z.string().min(1).max(highlightCommentLength.max),
  }),
  z.object({ intent: z.literal("uncomment"), commentId: z.uuid() }),
]);

// Marks passages of an article, and takes the comments on them.
export async function action({ params, request }: Route.ActionArgs) {
  const parsed = actionSchema.safeParse(
    Object.fromEntries(await request.formData()),
  );
  if (!parsed.success) {
    throw data(null, { status: 400 });
  }
  const input = parsed.data;
  if (input.intent === "add") {
    const result = await addHighlight({
      input: { articleId: params.articleId, text: input.text },
    });
    if (!result.ok) {
      throw data(null, { status: 404 });
    }
    return { ok: true as const, highlightId: result.highlightId };
  }
  if (input.intent === "comment") {
    const result = await addHighlightComment({
      input: { highlightId: input.highlightId, text: input.text },
    });
    if (!result.ok) {
      throw data(null, { status: 404 });
    }
    return { ok: true as const, highlightId: input.highlightId };
  }
  if (input.intent === "uncomment") {
    await removeHighlightComment({ input: { commentId: input.commentId } });
  } else {
    await removeHighlight({ input: { highlightId: input.highlightId } });
  }
  return { ok: true as const, highlightId: null };
}
