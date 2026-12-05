import { EmptyState, Group, ThemeIcon } from "@mantine/core";
import { IconChecks, IconFolder, IconInbox } from "@tabler/icons-react";
import {
  data,
  redirect,
  type ShouldRevalidateFunctionArgs,
} from "react-router";
import { useTranslations } from "use-intl";
import { z } from "zod";
import {
  ArticleList,
  ArticleListControls,
} from "@/app/_components/article-list";
import { actionFailure } from "@/app/_helpers/action-result";
import { pageTitle } from "@/app/_helpers/page-title";
import { readPreferences } from "@/app/_helpers/preferences";
import { cursorOf, routes } from "@/app/_helpers/routes";
import { PageContainer } from "@/components/page-container";
import { PageHeader } from "@/components/page-header";
import { folderNameLength } from "@/domain/folder";
import { getTranslations } from "@/i18n/translate";
import { getPrisma } from "@/prisma/client";
import { listArticles } from "@/queries/article";
import { findFolder } from "@/queries/feed";
import { deleteFolder } from "@/usecases/folder/delete";
import { renameFolder } from "@/usecases/folder/rename";
import { FolderMenu } from "./_components/folder-menu";
import type { Route } from "./+types/page";

const actionSchema = z.discriminatedUnion("intent", [
  z.object({
    intent: z.literal("rename"),
    name: z.string().trim().min(1).max(folderNameLength.max),
  }),
  z.object({ intent: z.literal("delete") }),
]);

export function meta({ loaderData }: Route.MetaArgs) {
  return loaderData == null
    ? []
    : [{ title: pageTitle(loaderData.folder.name) }];
}

export async function loader({ params, request }: Route.LoaderArgs) {
  const db = getPrisma();
  const folder = await findFolder(db, { id: params.folderId });
  if (folder == null) {
    throw data(null, { status: 404 });
  }
  const preferences = await readPreferences(request);
  return {
    folder: {
      id: folder.id,
      name: folder.name,
      feedCount: folder._count.feeds,
    },
    page: await listArticles(db, {
      filter: { kind: "folder", folderId: folder.id },
      unreadOnly: preferences.unreadOnly,
      cursor: cursorOf(request),
    }),
    preferences,
  };
}

export async function action({ params, request }: Route.ActionArgs) {
  const parsed = actionSchema.safeParse(
    Object.fromEntries(await request.formData()),
  );
  if (!parsed.success) {
    return actionFailure(getTranslations()("validation.invalid"));
  }
  const folderId = params.folderId;
  if (parsed.data.intent === "delete") {
    await deleteFolder({ input: { folderId } });
    return redirect(routes.articles.list);
  }
  const result = await renameFolder({
    input: { folderId, name: parsed.data.name },
  });
  if (!result.ok && result.failure.kind === "notFound") {
    throw data(null, { status: 404 });
  }
  return { ok: result.ok };
}

// A list is not loaded again for the articles scrolled past in it: they are
// shown as read where they are, and loading would take them from under the
// reader.
export function shouldRevalidate({
  formData,
  defaultShouldRevalidate,
}: ShouldRevalidateFunctionArgs) {
  return formData?.get("intent") === "scrolled"
    ? false
    : defaultShouldRevalidate;
}

export default function FolderPage({ loaderData }: Route.ComponentProps) {
  const translate = useTranslations();
  const { folder, page, preferences } = loaderData;
  return (
    <PageContainer>
      <PageHeader
        leading={
          <ThemeIcon size={56} radius="md" variant="light">
            <IconFolder size={30} />
          </ThemeIcon>
        }
        title={folder.name}
        description={translate("pages.folders.detail.feedCount", {
          count: folder.feedCount,
        })}
        actions={
          <Group gap="xs" wrap="nowrap">
            <ArticleListControls
              unreadOnly={preferences.unreadOnly}
              scope={{ folderId: folder.id }}
            />
            <FolderMenu folder={folder} />
          </Group>
        }
      />
      {page.articles.length > 0 ? (
        <ArticleList
          page={page}
          listing={preferences.unreadOnly ? "unread" : "all"}
          readOnScroll={preferences.readOnScroll}
        />
      ) : preferences.unreadOnly && folder.feedCount > 0 ? (
        <EmptyState
          mt="xl"
          icon={<IconChecks size={28} />}
          title={translate("components.articleList.allRead")}
        />
      ) : (
        <EmptyState
          mt="xl"
          icon={<IconInbox size={28} />}
          title={translate("pages.folders.detail.empty")}
          description={translate("pages.folders.detail.emptyDescription")}
        />
      )}
    </PageContainer>
  );
}
