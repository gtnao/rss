import { ActionIcon, Tooltip } from "@mantine/core";
import {
  IconBookmark,
  IconBookmarkFilled,
  IconCircle,
  IconCircleCheck,
  IconStar,
  IconStarFilled,
} from "@tabler/icons-react";
import type { ReactNode } from "react";
import { useSubmit } from "react-router";
import { useTranslations } from "use-intl";
import {
  type ArticleMark,
  noteMarked,
  noteRead,
  useArticleMarks,
} from "@/app/_helpers/article-marks";
import { routes } from "@/app/_helpers/routes";
import classes from "./article-list.module.css";

type Props = {
  article: { id: string; read: boolean; favorite: boolean; readLater: boolean };
  // Called once something was done, to put the row back as it was.
  onDone: () => void;
};

// What can be done with an article without opening it: shown over its row
// under a pointer, and beside it, swiped into view, on a touch screen.
export function ArticleRowActions({ article, onDone }: Props) {
  const translate = useTranslations("pages.articles.detail");
  const { isRead, isMarked } = useArticleMarks();
  const submit = useSubmit();
  // Each on a request of its own, so that one does not cancel another, and
  // shown as done at once: the lists loaded keep what they were told.
  const send = (fields: Record<string, string>) => {
    void submit(fields, {
      method: "post",
      action: routes.articles.detail(article.id),
      navigate: false,
    });
    onDone();
  };
  const read = isRead(article);
  const toggleMark = (mark: ArticleMark) => {
    const on = !isMarked(article, mark);
    noteMarked(article.id, mark, on);
    send({ intent: "mark", mark, marked: String(on) });
  };
  const favorite = isMarked(article, "favorite");
  const readLater = isMarked(article, "readLater");
  return (
    <div className={classes.actions}>
      <RowAction
        label={translate(read ? "markUnread" : "markRead")}
        onClick={() => {
          noteRead([article.id], !read);
          send({ intent: "read", read: String(!read) });
        }}
      >
        {read ? <IconCircleCheck size={18} /> : <IconCircle size={18} />}
      </RowAction>
      <RowAction
        label={translate(favorite ? "removeFavorite" : "addFavorite")}
        active={favorite}
        onClick={() => toggleMark("favorite")}
      >
        {favorite ? <IconStarFilled size={18} /> : <IconStar size={18} />}
      </RowAction>
      <RowAction
        label={translate(readLater ? "removeReadLater" : "addReadLater")}
        active={readLater}
        onClick={() => toggleMark("readLater")}
      >
        {readLater ? (
          <IconBookmarkFilled size={18} />
        ) : (
          <IconBookmark size={18} />
        )}
      </RowAction>
    </div>
  );
}

function RowAction({
  label,
  active = false,
  onClick,
  children,
}: {
  label: string;
  active?: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <Tooltip label={label}>
      <ActionIcon
        variant="subtle"
        color="gray"
        aria-label={label}
        data-active={active || undefined}
        className={classes.action}
        onClick={onClick}
      >
        {children}
      </ActionIcon>
    </Tooltip>
  );
}
