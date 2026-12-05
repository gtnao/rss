import { ActionIcon, Button, Group, Textarea, Tooltip } from "@mantine/core";
import {
  IconHighlight,
  IconNote,
  IconPencil,
  IconTrash,
} from "@tabler/icons-react";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { useFetcher } from "react-router";
import { useTranslations } from "use-intl";
import { routes } from "@/app/_helpers/routes";
import { highlightNoteLength, highlightTextLength } from "@/domain/highlight";
import { findTextRanges } from "@/lib/text-ranges";
import classes from "./highlights.module.css";

export type Highlight = { id: string; text: string; note: string };

// The name the marked passages are painted under (see the style sheet).
const paintName = "article-highlight";

type AreaProps = {
  articleId: string;
  highlights: Highlight[];
  children: ReactNode;
};

// What the article says, with the passages the reader marked painted in it,
// and a button to mark the passage selected.
export function HighlightArea({ articleId, highlights, children }: AreaProps) {
  const translate = useTranslations("pages.articles.detail.highlights");
  const area = useRef<HTMLDivElement>(null);
  const adding = useFetcher();
  // The passage selected, and where the button to mark it stands.
  const [selected, setSelected] = useState<{
    text: string;
    top: number;
    left: number;
  } | null>(null);

  // Paints the passages wherever they stand in what is shown now: the text
  // arrives after the page, and changes with the translation.
  useEffect(() => {
    const root = area.current;
    if (
      root == null ||
      typeof Highlight === "undefined" ||
      !("highlights" in CSS)
    ) {
      return;
    }
    const paint = () => {
      const ranges = highlights.flatMap((highlight) =>
        findTextRanges(root, highlight.text),
      );
      if (ranges.length === 0) {
        CSS.highlights.delete(paintName);
      } else {
        CSS.highlights.set(paintName, new Highlight(...ranges));
      }
    };
    paint();
    const observer = new MutationObserver(paint);
    observer.observe(root, { childList: true, subtree: true });
    return () => {
      observer.disconnect();
      CSS.highlights.delete(paintName);
    };
  }, [highlights]);

  useEffect(() => {
    const track = () => {
      const root = area.current;
      const selection = document.getSelection();
      if (
        root == null ||
        selection == null ||
        selection.isCollapsed ||
        selection.rangeCount === 0 ||
        !root.contains(selection.getRangeAt(0).commonAncestorContainer)
      ) {
        setSelected(null);
        return;
      }
      const text = selection.toString().trim();
      const rect = selection.getRangeAt(0).getBoundingClientRect();
      const box = root.getBoundingClientRect();
      setSelected(
        text === ""
          ? null
          : {
              text: text.slice(0, highlightTextLength.max),
              // Below the passage: above it is where a phone shows its own
              // menu.
              top: rect.bottom - box.top + 8,
              left: Math.max(
                0,
                Math.min(rect.left - box.left, box.width - 160),
              ),
            },
      );
    };
    document.addEventListener("selectionchange", track);
    return () => document.removeEventListener("selectionchange", track);
  }, []);

  return (
    <div ref={area} className={classes.area}>
      {children}
      {selected != null && (
        <Button
          className={classes.add}
          style={{ top: selected.top, left: selected.left }}
          size="compact-sm"
          leftSection={<IconHighlight size={15} />}
          // The selection is kept while the button is pressed.
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => {
            void adding.submit(
              { intent: "add", text: selected.text },
              { method: "post", action: routes.articles.highlights(articleId) },
            );
            document.getSelection()?.removeAllRanges();
            setSelected(null);
          }}
        >
          {translate("add")}
        </Button>
      )}
    </div>
  );
}

type ListProps = { articleId: string; highlights: Highlight[] };

// The passages the reader marked in the article and what they noted, with a
// place to note something of the article as a whole.
export function HighlightList({ articleId, highlights }: ListProps) {
  const translate = useTranslations("pages.articles.detail.highlights");
  const [noting, setNoting] = useState(false);
  return (
    <section className={classes.list} aria-label={translate("title")}>
      <Group justify="space-between" mb="xs">
        <h2 className={classes.title}>
          <IconHighlight size={14} />
          {translate("title")}
        </h2>
        <Button
          variant="subtle"
          size="compact-xs"
          leftSection={<IconNote size={14} />}
          onClick={() => setNoting(true)}
        >
          {translate("addNote")}
        </Button>
      </Group>
      {highlights.length === 0 && !noting && (
        <p className={classes.hint}>{translate("hint")}</p>
      )}
      <ul className={classes.items}>
        {highlights.map((highlight) => (
          <HighlightItem
            key={highlight.id}
            articleId={articleId}
            highlight={highlight}
          />
        ))}
      </ul>
      {noting && (
        <NoteForm
          articleId={articleId}
          fields={{ intent: "add", text: "" }}
          note=""
          onDone={() => setNoting(false)}
        />
      )}
    </section>
  );
}

function HighlightItem(props: { articleId: string; highlight: Highlight }) {
  const translate = useTranslations("pages.articles.detail.highlights");
  const { articleId, highlight } = props;
  const removing = useFetcher();
  const [editing, setEditing] = useState(false);
  if (removing.state !== "idle") {
    // Gone from the click, before the server has answered.
    return null;
  }
  return (
    <li className={classes.item}>
      <div className={classes.body}>
        {highlight.text !== "" && (
          <blockquote className={classes.quote}>{highlight.text}</blockquote>
        )}
        {editing ? (
          <NoteForm
            articleId={articleId}
            fields={{ intent: "annotate", highlightId: highlight.id }}
            note={highlight.note}
            onDone={() => setEditing(false)}
          />
        ) : (
          highlight.note !== "" && (
            <p className={classes.note}>{highlight.note}</p>
          )
        )}
      </div>
      <Group gap={2} wrap="nowrap" className={classes.actions}>
        <Tooltip label={translate("editNote")}>
          <ActionIcon
            variant="subtle"
            color="gray"
            size="sm"
            aria-label={translate("editNote")}
            onClick={() => setEditing(true)}
          >
            <IconPencil size={14} />
          </ActionIcon>
        </Tooltip>
        <Tooltip label={translate("remove")}>
          <ActionIcon
            variant="subtle"
            color="gray"
            size="sm"
            aria-label={translate("remove")}
            onClick={() =>
              void removing.submit(
                { intent: "remove", highlightId: highlight.id },
                {
                  method: "post",
                  action: routes.articles.highlights(articleId),
                },
              )
            }
          >
            <IconTrash size={14} />
          </ActionIcon>
        </Tooltip>
      </Group>
    </li>
  );
}

function NoteForm(props: {
  articleId: string;
  // What is sent with the note: which highlight it is of, or that it is new.
  fields: Record<string, string>;
  note: string;
  onDone: () => void;
}) {
  const translate = useTranslations();
  const saving = useFetcher();
  const [note, setNote] = useState(props.note);
  const save = () => {
    void saving.submit(
      { ...props.fields, note },
      { method: "post", action: routes.articles.highlights(props.articleId) },
    );
    props.onDone();
  };
  return (
    <div className={classes.form}>
      <Textarea
        autoFocus
        autosize
        minRows={2}
        maxRows={10}
        size="sm"
        maxLength={highlightNoteLength.max}
        aria-label={translate("pages.articles.detail.highlights.note")}
        placeholder={translate("pages.articles.detail.highlights.note")}
        value={note}
        onChange={(event) => setNote(event.currentTarget.value)}
        onKeyDown={(event) => {
          if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) {
            save();
          }
        }}
      />
      <Group gap="xs" justify="flex-end" mt="xs">
        <Button variant="default" size="compact-sm" onClick={props.onDone}>
          {translate("actions.cancel")}
        </Button>
        <Button size="compact-sm" onClick={save}>
          {translate("actions.save")}
        </Button>
      </Group>
    </div>
  );
}
