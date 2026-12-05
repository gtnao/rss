import { z } from "zod";
import { actionFailure } from "@/app/_helpers/action-result";
import { getTranslations } from "@/i18n/translate";
import { markArticlesRead } from "@/usecases/article/read";
import { markAllArticlesRead } from "@/usecases/article/read-all";
import { undoMarkAllArticlesRead } from "@/usecases/article/undo-read-all";
import type { Route } from "./+types/route";

// How many articles one request marks: what a list scrolls past in a moment.
const maxArticles = 200;

const formSchema = z.discriminatedUnion("intent", [
  // The articles a list was scrolled past.
  z.object({
    intent: z.literal("scrolled"),
    articleIds: z
      .string()
      .transform((value) => value.split(",").filter((id) => id !== ""))
      .pipe(z.array(z.uuid()).min(1).max(maxArticles)),
  }),
  z.object({
    intent: z.literal("all"),
    feedId: z.uuid().optional(),
    folderId: z.uuid().optional(),
  }),
  z.object({ intent: z.literal("undoAll"), markedAt: z.coerce.date() }),
]);

export async function action({ request }: Route.ActionArgs) {
  const parsed = formSchema.safeParse(
    Object.fromEntries(await request.formData()),
  );
  if (!parsed.success) {
    return actionFailure(getTranslations()("validation.invalid"));
  }
  const input = parsed.data;
  switch (input.intent) {
    case "scrolled":
      await markArticlesRead({
        input: { articleIds: input.articleIds, read: true },
      });
      return { ok: true as const };
    case "all": {
      const result = await markAllArticlesRead({
        input: {
          feedId: input.feedId ?? null,
          folderId: input.folderId ?? null,
        },
      });
      return {
        ok: true as const,
        marked: { at: result.markedAt.toISOString(), count: result.count },
      };
    }
    case "undoAll":
      await undoMarkAllArticlesRead({ input: { markedAt: input.markedAt } });
      return { ok: true as const };
  }
}
