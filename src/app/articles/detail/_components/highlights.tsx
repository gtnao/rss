import { ActionIcon, Button, Drawer, Textarea, Tooltip } from "@mantine/core";
import {
  IconArrowUp,
  IconHighlight,
  IconMessagePlus,
  IconTrash,
  IconX,
} from "@tabler/icons-react";
import {
  type ReactNode,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { useFetcher } from "react-router";
import { useFormatter, useTranslations } from "use-intl";
import { routes } from "@/app/_helpers/routes";
import {
  highlightCommentLength,
  highlightTextLength,
} from "@/domain/highlight";
import { findTextRanges } from "@/lib/text-ranges";
import classes from "./highlights.module.css";

export type Highlight = {
  id: string;
  text: string;
  comments: { id: string; text: string; createdAt: Date }[];
};

// The names the marked passages are painted under (see the style sheet):
// all of them, and the one whose comments are in hand.
const paintName = "article-highlight";
const activePaintName = "article-highlight-active";
// The room left between two cards in the margin.
const cardGap = 8;

type Props = {
  articleId: string;
  highlights: Highlight[];
  children: ReactNode;
};

type Added = { ok: true; highlightId: string | null };

// What the article says, with the passages the reader marked painted in it
// and the comments on each beside it in the margin, as on a shared
// document. Where there is no margin, a passage opens its comments when it
// is pressed.
export function HighlightArea({ articleId, highlights, children }: Props) {
  const translate = useTranslations("pages.articles.detail.highlights");
  const area = useRef<HTMLDivElement>(null);
  const margin = useRef<HTMLDivElement>(null);
  const cards = useRef(new Map<string, HTMLElement>());
  // Where each passage stands, by its highlight.
  const ranges = useRef(new Map<string, Range[]>());
  const adding = useFetcher<Added>();
  // The highlight whose comments are in hand.
  const [activeId, setActiveId] = useState<string | null>(null);
  // Whether its comments are shown over the page, for want of a margin.
  const [sheet, setSheet] = useState(false);
  // How far down the margin each card stands.
  const [tops, setTops] = useState<Record<string, number>>({});
  // The passage selected, and where the buttons to mark it stand.
  const [selected, setSelected] = useState<{
    text: string;
    top: number;
    left: number;
  } | null>(null);

  const hasMargin = useCallback(
    () =>
      margin.current != null &&
      getComputedStyle(margin.current).display !== "none",
    [],
  );
  const open = useCallback(
    (id: string) => {
      setActiveId(id);
      setSheet(!hasMargin());
    },
    [hasMargin],
  );

  // A passage just marked to be commented on has its comments opened.
  const added = adding.state === "idle" ? adding.data?.highlightId : null;
  const commentOnAdded = useRef(false);
  useEffect(() => {
    if (added != null && commentOnAdded.current) {
      commentOnAdded.current = false;
      open(added);
    }
  }, [added, open]);

  // Stands each card beside its passage, below the card before it where
  // they would overlap.
  const place = useCallback(() => {
    const root = area.current;
    if (root == null) {
      return;
    }
    const origin = root.getBoundingClientRect().top;
    const anchored = highlights
      .flatMap((highlight) => {
        const first = ranges.current.get(highlight.id)?.[0];
        return first == null
          ? []
          : [
              {
                id: highlight.id,
                top: first.getBoundingClientRect().top - origin,
              },
            ];
      })
      .sort((one, other) => one.top - other.top);
    let free = 0;
    const next: Record<string, number> = {};
    for (const { id, top } of anchored) {
      const placed = Math.max(top, free);
      next[id] = placed;
      free = placed + (cards.current.get(id)?.offsetHeight ?? 0) + cardGap;
    }
    setTops((current) =>
      JSON.stringify(current) === JSON.stringify(next) ? current : next,
    );
  }, [highlights]);

  // Paints the passages wherever they stand in what is shown now: the text
  // arrives after the page, and changes with the translation.
  useEffect(() => {
    const root = area.current;
    const content = root?.firstElementChild;
    if (
      root == null ||
      content == null ||
      typeof Highlight === "undefined" ||
      !("highlights" in CSS)
    ) {
      return;
    }
    const paint = () => {
      ranges.current = new Map(
        highlights.map((highlight) => [
          highlight.id,
          findTextRanges(content, highlight.text),
        ]),
      );
      const all = [...ranges.current.values()].flat();
      if (all.length === 0) {
        CSS.highlights.delete(paintName);
      } else {
        CSS.highlights.set(paintName, new Highlight(...all));
      }
      place();
    };
    paint();
    const mutations = new MutationObserver(paint);
    mutations.observe(content, { childList: true, subtree: true });
    const sizes = new ResizeObserver(place);
    sizes.observe(root);
    return () => {
      mutations.disconnect();
      sizes.disconnect();
      CSS.highlights.delete(paintName);
    };
  }, [highlights, place]);

  // The passage in hand is painted over the others.
  // biome-ignore lint/correctness/useExhaustiveDependencies: painted again with the passages.
  useEffect(() => {
    if (typeof Highlight === "undefined" || !("highlights" in CSS)) {
      return;
    }
    const active = activeId == null ? [] : (ranges.current.get(activeId) ?? []);
    if (active.length === 0) {
      CSS.highlights.delete(activePaintName);
    } else {
      CSS.highlights.set(activePaintName, new Highlight(...active));
    }
    return () => {
      CSS.highlights.delete(activePaintName);
    };
  }, [activeId, highlights, tops]);

  // The cards change height as comments come and go.
  useLayoutEffect(() => {
    place();
  });

  useEffect(() => {
    const track = () => {
      const content = area.current?.firstElementChild;
      const selection = document.getSelection();
      if (
        area.current == null ||
        content == null ||
        selection == null ||
        selection.isCollapsed ||
        selection.rangeCount === 0 ||
        !content.contains(selection.getRangeAt(0).commonAncestorContainer)
      ) {
        setSelected(null);
        return;
      }
      const text = selection.toString().trim();
      const rect = selection.getRangeAt(0).getBoundingClientRect();
      const box = area.current.getBoundingClientRect();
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
                Math.min(rect.left - box.left, box.width - 220),
              ),
            },
      );
    };
    document.addEventListener("selectionchange", track);
    return () => document.removeEventListener("selectionchange", track);
  }, []);

  const mark = (comment: boolean) => {
    if (selected == null) {
      return;
    }
    commentOnAdded.current = comment;
    void adding.submit(
      { intent: "add", text: selected.text },
      { method: "post", action: routes.articles.highlights(articleId) },
    );
    document.getSelection()?.removeAllRanges();
    setSelected(null);
  };

  // The highlight a press landed on, if any.
  const pressed = (event: React.MouseEvent): string | null => {
    const at = caretAt(event.clientX, event.clientY);
    if (at == null) {
      return null;
    }
    for (const [id, found] of ranges.current) {
      if (found.some((range) => range.isPointInRange(at.node, at.offset))) {
        return id;
      }
    }
    return null;
  };

  const active = highlights.find((highlight) => highlight.id === activeId);
  return (
    <div ref={area} className={classes.area}>
      {/* biome-ignore lint/a11y/noStaticElementInteractions: pressing a marked passage opens its comments, which the cards beside it offer too. */}
      {/* biome-ignore lint/a11y/useKeyWithClickEvents: as above. */}
      <div
        onClick={(event) => {
          if (document.getSelection()?.isCollapsed === false) {
            return;
          }
          const id = pressed(event);
          if (id != null) {
            open(id);
          } else if (!sheet) {
            setActiveId(null);
          }
        }}
      >
        {children}
      </div>
      {selected != null && (
        <Button.Group
          className={classes.add}
          style={{ top: selected.top, left: selected.left }}
        >
          <Button
            size="compact-sm"
            leftSection={<IconHighlight size={15} />}
            // The selection is kept while the button is pressed.
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => mark(false)}
          >
            {translate("add")}
          </Button>
          <Button
            size="compact-sm"
            leftSection={<IconMessagePlus size={15} />}
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => mark(true)}
          >
            {translate("comment")}
          </Button>
        </Button.Group>
      )}
      <div ref={margin} className={classes.margin}>
        {highlights.map((highlight) => (
          // biome-ignore lint/a11y/useKeyWithClickEvents: the card's own fields take the keyboard.
          <section
            key={highlight.id}
            ref={(element) => {
              if (element == null) {
                cards.current.delete(highlight.id);
              } else {
                cards.current.set(highlight.id, element);
              }
            }}
            className={classes.card}
            data-active={highlight.id === activeId || undefined}
            // Out of sight until it is known where it stands.
            data-placed={tops[highlight.id] != null || undefined}
            style={{ top: tops[highlight.id] ?? 0 }}
            aria-label={translate("commentsOn", {
              passage: highlight.text.slice(0, 40),
            })}
            onFocus={() => setActiveId(highlight.id)}
            onClick={() => setActiveId(highlight.id)}
          >
            <Thread
              articleId={articleId}
              highlight={highlight}
              active={highlight.id === activeId && !sheet}
            />
          </section>
        ))}
      </div>
      <Drawer
        opened={sheet && active != null}
        onClose={() => {
          setSheet(false);
          setActiveId(null);
        }}
        position="bottom"
        classNames={{ content: classes.sheet }}
        title={translate("comments")}
      >
        {active != null && (
          <>
            <blockquote className={classes.quote}>{active.text}</blockquote>
            <Thread articleId={articleId} highlight={active} active />
          </>
        )}
      </Drawer>
    </div>
  );
}

// Where in the text a point of the screen falls.
function caretAt(x: number, y: number): { node: Node; offset: number } | null {
  if ("caretPositionFromPoint" in document) {
    const position = document.caretPositionFromPoint(x, y);
    return position == null
      ? null
      : { node: position.offsetNode, offset: position.offset };
  }
  const range = (
    document as Document & {
      caretRangeFromPoint?: (x: number, y: number) => Range | null;
    }
  ).caretRangeFromPoint?.(x, y);
  return range == null
    ? null
    : { node: range.startContainer, offset: range.startOffset };
}

// The comments on a marked passage, oldest first, and where to write
// another.
function Thread(props: {
  articleId: string;
  highlight: Highlight;
  // In hand: there is a field to write in.
  active: boolean;
}) {
  const translate = useTranslations("pages.articles.detail.highlights");
  const format = useFormatter();
  const { articleId, highlight, active } = props;
  const action = routes.articles.highlights(articleId);
  const commenting = useFetcher();
  const removing = useFetcher();
  const [draft, setDraft] = useState("");
  const field = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    if (active) {
      field.current?.focus({ preventScroll: true });
    }
  }, [active]);
  const send = () => {
    const text = draft.trim();
    if (text === "") {
      return;
    }
    setDraft("");
    void commenting.submit(
      { intent: "comment", highlightId: highlight.id, text },
      { method: "post", action },
    );
  };
  // Shown from the click, before the server has answered.
  const sending = commenting.formData?.get("text");
  const removed = removing.formData?.get("commentId");
  const comments = highlight.comments.filter(
    (comment) => comment.id !== removed,
  );
  return (
    <div className={classes.thread}>
      {comments.length === 0 && typeof sending !== "string" && !active && (
        <p className={classes.empty}>{translate("noComments")}</p>
      )}
      <ul className={classes.comments}>
        {comments.map((comment) => (
          <li key={comment.id} className={classes.comment}>
            <div className={classes.meta}>
              <time dateTime={comment.createdAt.toISOString()}>
                {format.dateTime(comment.createdAt, {
                  dateStyle: "medium",
                  timeStyle: "short",
                })}
              </time>
              <Tooltip label={translate("removeComment")}>
                <ActionIcon
                  variant="subtle"
                  color="gray"
                  size="xs"
                  className={classes.remove}
                  aria-label={translate("removeComment")}
                  onClick={() =>
                    void removing.submit(
                      { intent: "uncomment", commentId: comment.id },
                      { method: "post", action },
                    )
                  }
                >
                  <IconX size={12} />
                </ActionIcon>
              </Tooltip>
            </div>
            <p className={classes.text}>{comment.text}</p>
          </li>
        ))}
        {typeof sending === "string" && (
          <li className={classes.comment} data-pending>
            <p className={classes.text}>{sending}</p>
          </li>
        )}
      </ul>
      {active && (
        <div className={classes.form}>
          {/* The button stands beside the field, not in it: inside, the
            field's own scrollbar showed under it. */}
          <div className={classes.write}>
            <Textarea
              className={classes.field}
              ref={field}
              autosize
              minRows={1}
              maxRows={8}
              size="xs"
              maxLength={highlightCommentLength.max}
              aria-label={translate("write")}
              placeholder={translate("write")}
              value={draft}
              onChange={(event) => setDraft(event.currentTarget.value)}
              onKeyDown={(event) => {
                // Enter sends, but not the Enter that settles what is being
                // typed in Japanese.
                if (
                  event.key === "Enter" &&
                  !event.shiftKey &&
                  !event.nativeEvent.isComposing
                ) {
                  event.preventDefault();
                  send();
                }
              }}
            />
            <ActionIcon
              size="md"
              radius="xl"
              disabled={draft.trim() === ""}
              aria-label={translate("send")}
              onClick={send}
            >
              <IconArrowUp size={15} />
            </ActionIcon>
          </div>
          <Button
            variant="subtle"
            color="gray"
            size="compact-xs"
            mt={6}
            leftSection={<IconTrash size={13} />}
            onClick={() =>
              void removing.submit(
                { intent: "remove", highlightId: highlight.id },
                { method: "post", action },
              )
            }
          >
            {translate("remove")}
          </Button>
        </div>
      )}
    </div>
  );
}
