import { ActionIcon, Button, EmptyState, Menu, Text } from "@mantine/core";
import {
  IconDots,
  IconFileText,
  IconMessages,
  IconPlus,
  IconTrash,
} from "@tabler/icons-react";
import { data, Link, redirect, useFetcher } from "react-router";
import { useFormatter, useTranslations } from "use-intl";
import { z } from "zod";
import { actionFailure } from "@/app/_helpers/action-result";
import { pageTitle } from "@/app/_helpers/page-title";
import { routes } from "@/app/_helpers/routes";
import { PageContainer } from "@/components/page-container";
import { PageHeader } from "@/components/page-header";
import { getTranslations } from "@/i18n/translate";
import { getPrisma } from "@/prisma/client";
import { listChats } from "@/queries/chat";
import { createChat } from "@/usecases/chat/create";
import { deleteChat } from "@/usecases/chat/delete";
import type { Route } from "./+types/page";
import classes from "./page.module.css";

const actionSchema = z.discriminatedUnion("intent", [
  z.object({
    intent: z.literal("create"),
    // The article the conversation is to be about.
    articleId: z.uuid().optional(),
    // Present to be told the conversation instead of being led to its
    // page: for one opened where the reader already is.
    stay: z.literal("true").optional(),
  }),
  z.object({ intent: z.literal("delete"), chatId: z.uuid() }),
]);

export function meta() {
  return [{ title: pageTitle(getTranslations()("pages.chats.title")) }];
}

export async function loader() {
  return { chats: await listChats(getPrisma()), now: new Date() };
}

export async function action({ request }: Route.ActionArgs) {
  const parsed = actionSchema.safeParse(
    Object.fromEntries(await request.formData()),
  );
  if (!parsed.success) {
    return actionFailure(getTranslations()("validation.invalid"));
  }
  if (parsed.data.intent === "delete") {
    await deleteChat({ input: { chatId: parsed.data.chatId } });
    return { ok: true as const };
  }
  const result = await createChat({
    input: { articleId: parsed.data.articleId ?? null },
  });
  if (!result.ok) {
    throw data(null, { status: 404 });
  }
  return parsed.data.stay === "true"
    ? { ok: true as const, chatId: result.chatId }
    : redirect(routes.chats.detail(result.chatId));
}

export default function ChatsPage({ loaderData }: Route.ComponentProps) {
  const translate = useTranslations();
  const format = useFormatter();
  const creating = useFetcher();
  const deleting = useFetcher();
  const newChat = (
    <Button
      leftSection={<IconPlus size={16} />}
      loading={creating.state !== "idle"}
      onClick={() =>
        void creating.submit({ intent: "create" }, { method: "post" })
      }
    >
      {translate("pages.chats.new")}
    </Button>
  );
  return (
    <PageContainer>
      <PageHeader title={translate("pages.chats.title")} actions={newChat} />
      {loaderData.chats.length === 0 ? (
        <EmptyState
          mt="xl"
          icon={<IconMessages size={28} />}
          title={translate("pages.chats.empty")}
          description={translate("pages.chats.emptyDescription")}
        />
      ) : (
        <ul className={classes.list}>
          {loaderData.chats.map((chat) => (
            <li key={chat.id} className={classes.row}>
              <div className={classes.body}>
                <Link
                  to={routes.chats.detail(chat.id)}
                  className={classes.title}
                >
                  {chat.title ?? translate("pages.chats.untitled")}
                </Link>
                <div className={classes.meta}>
                  <time dateTime={chat.updatedAt.toISOString()}>
                    {format.relativeTime(chat.updatedAt, loaderData.now)}
                  </time>
                  {chat.article != null && (
                    <Link
                      to={routes.articles.detail(chat.article.id)}
                      className={classes.article}
                    >
                      <IconFileText size={13} />
                      <Text span inherit truncate>
                        {chat.article.title}
                      </Text>
                    </Link>
                  )}
                </div>
              </div>
              <Menu position="bottom-end">
                <Menu.Target>
                  <ActionIcon
                    variant="subtle"
                    color="gray"
                    aria-label={translate("pages.chats.menu")}
                  >
                    <IconDots size={16} />
                  </ActionIcon>
                </Menu.Target>
                <Menu.Dropdown>
                  <Menu.Item
                    color="red"
                    leftSection={<IconTrash size={16} />}
                    onClick={() =>
                      void deleting.submit(
                        { intent: "delete", chatId: chat.id },
                        { method: "post" },
                      )
                    }
                  >
                    {translate("actions.delete")}
                  </Menu.Item>
                </Menu.Dropdown>
              </Menu>
            </li>
          ))}
        </ul>
      )}
    </PageContainer>
  );
}
