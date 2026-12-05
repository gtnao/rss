import { z } from "zod";
import { actionFailure } from "@/app/_helpers/action-result";
import { folderNameLength } from "@/domain/folder";
import { getTranslations } from "@/i18n/translate";
import { arrangeFeeds } from "@/usecases/feed/arrange";
import { createFolder } from "@/usecases/folder/create";
import { reorderFolders } from "@/usecases/folder/reorder";
import type { Route } from "./+types/route";

const ids = z
  .string()
  .transform((value) => value.split(",").filter((id) => id !== ""))
  .pipe(z.array(z.uuid()).max(500));

const formSchema = z.discriminatedUnion("intent", [
  z.object({
    intent: z.literal("create"),
    name: z.string().trim().min(1).max(folderNameLength.max),
    // A feed to put in the new folder.
    feedId: z.uuid().optional(),
  }),
  z.object({ intent: z.literal("reorder"), folderIds: ids }),
  z.object({
    intent: z.literal("arrangeFeeds"),
    // Empty for the feeds in no folder.
    folderId: z.union([z.uuid(), z.literal("")]),
    feedIds: ids,
  }),
]);

// What is done with folders apart from one folder's own page.
export async function action({ request }: Route.ActionArgs) {
  const translate = getTranslations();
  const parsed = formSchema.safeParse(
    Object.fromEntries(await request.formData()),
  );
  if (!parsed.success) {
    return actionFailure(translate("validation.invalid"));
  }
  const input = parsed.data;
  switch (input.intent) {
    case "create": {
      const result = await createFolder({
        input: { name: input.name, feedId: input.feedId ?? null },
      });
      return result.ok
        ? { ok: true as const, folderId: result.folderId }
        : actionFailure(translate("validation.required"));
    }
    case "reorder":
      await reorderFolders({ input });
      return { ok: true as const };
    case "arrangeFeeds": {
      const result = await arrangeFeeds({
        input: {
          folderId: input.folderId === "" ? null : input.folderId,
          feedIds: input.feedIds,
        },
      });
      return result.ok
        ? { ok: true as const }
        : actionFailure(translate("validation.invalid"));
    }
  }
}
