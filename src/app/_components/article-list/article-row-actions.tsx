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
import { useTranslations } from "use-intl";
import { useArticleMarks } from "@/app/_helpers/article-marks";
import classes from "./article-list.module.css";
import { useArticleToggles } from "./use-article-toggles";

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
  const { toggleRead, toggleMark } = useArticleToggles();
  const read = isRead(article);
  const favorite = isMarked(article, "favorite");
  const readLater = isMarked(article, "readLater");
  return (
    <div className={classes.actions}>
      <RowAction
        label={translate(read ? "markUnread" : "markRead")}
        onClick={() => {
          toggleRead(article);
          onDone();
        }}
      >
        {read ? <IconCircleCheck size={18} /> : <IconCircle size={18} />}
      </RowAction>
      <RowAction
        label={translate(favorite ? "removeFavorite" : "addFavorite")}
        active={favorite}
        onClick={() => {
          toggleMark(article, "favorite");
          onDone();
        }}
      >
        {favorite ? <IconStarFilled size={18} /> : <IconStar size={18} />}
      </RowAction>
      <RowAction
        label={translate(readLater ? "removeReadLater" : "addReadLater")}
        active={readLater}
        onClick={() => {
          toggleMark(article, "readLater");
          onDone();
        }}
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
