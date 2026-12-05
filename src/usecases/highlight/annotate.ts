import { highlightNoteLength } from "@/domain/highlight";
import { getPrisma } from "@/prisma/client";
import type { UsecaseResult } from "@/usecases/_helpers/result";

type Args = { input: { highlightId: string; note: string } };

type Result = UsecaseResult<{ kind: "notFound" }>;

// Writes what is noted of a marked passage. A note on the article as a
// whole that is emptied is gone.
export async function annotateHighlight({ input }: Args): Promise<Result> {
  const db = getPrisma();
  const note = input.note.trim().slice(0, highlightNoteLength.max);
  const highlight = await db.articleHighlight.findUnique({
    where: { id: input.highlightId },
    select: { id: true, text: true },
  });
  if (highlight == null) {
    return { ok: false, failure: { kind: "notFound" } };
  }
  if (highlight.text === "" && note === "") {
    await db.articleHighlight.delete({ where: { id: highlight.id } });
  } else {
    await db.articleHighlight.update({
      where: { id: highlight.id },
      data: { note },
    });
  }
  return { ok: true };
}
