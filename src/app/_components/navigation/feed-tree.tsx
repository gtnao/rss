import {
  type CollisionDetection,
  closestCenter,
  DndContext,
  type DragEndEvent,
  type DragMoveEvent,
  KeyboardSensor,
  MeasuringStrategy,
  PointerSensor,
  pointerWithin,
  TouchSensor,
  type UniqueIdentifier,
  useDroppable,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { IconChevronRight, IconFolder } from "@tabler/icons-react";
import {
  type HTMLAttributes,
  type ReactNode,
  useEffect,
  useId,
  useRef,
  useState,
} from "react";
import { Link, useFetcher, useLocation } from "react-router";
import { useFormatter, useTranslations } from "use-intl";
import { FeedAvatar } from "@/app/_components/feed-avatar";
import { routes } from "@/app/_helpers/routes";
import classes from "./navigation.module.css";

export type NavigationFeed = {
  id: string;
  title: string;
  iconUrl: string | null;
  paused: boolean;
  unreadCount: number;
};

export type NavigationFolder = {
  id: string;
  name: string;
  collapsed: boolean;
  feeds: NavigationFeed[];
};

type Props = {
  folders: NavigationFolder[];
  // The feeds in no folder.
  feeds: NavigationFeed[];
};

// Which feeds stand where, by id.
type Arrangement = {
  folders: { id: string; feedIds: string[] }[];
  // Of the feeds in no folder.
  looseIds: string[];
};

// Where a dragged feed would be put, when that is not among the feeds it is
// already with.
type Target = {
  folderId: string | null;
  // The feed it would stand next to. Null for the end.
  feedId: string | null;
  after: boolean;
};

// How a row shows that the dragged feed would be put by it or in it.
type DropMark = "before" | "after" | "into";

const looseZoneId = "loose";
const folderKey = (id: string) => `folder:${id}`;
const feedKey = (id: string) => `feed:${id}`;

function parsed(key: UniqueIdentifier): {
  kind: "folder" | "feed" | "loose";
  id: string;
} {
  const [kind, id] = String(key).split(":");
  return kind === "folder" || kind === "feed"
    ? { kind, id: id ?? "" }
    : { kind: "loose", id: "" };
}

// The folders with their feeds, then the feeds in no folder. Dragging puts
// folders in order, feeds in order within their folder, and a feed into
// another folder or out of one: onto a folder's own row to put it at the
// folder's end, among a folder's feeds to put it there.
export function FeedTree({ folders, feeds }: Props) {
  const translate = useTranslations("navigation");
  const id = useId();
  const arranging = useFetcher();
  const collapsing = useFetcher();
  const send = (values: Record<string, string>) =>
    void arranging.submit(values, {
      method: "post",
      action: routes.folders.manage,
    });
  // Shown as set from the click, before the server has answered.
  const pending = collapsing.formData;
  const isCollapsed = (folder: NavigationFolder) =>
    pending?.get("folderId") === folder.id
      ? pending.get("collapsed") === "true"
      : folder.collapsed;

  const given: Arrangement = {
    folders: folders.map((folder) => ({
      id: folder.id,
      feedIds: folder.feeds.map((feed) => feed.id),
    })),
    looseIds: feeds.map((feed) => feed.id),
  };
  // The arrangement as dragged, shown until the feeds come back in it.
  // Forgotten when what is given itself changes.
  const from = JSON.stringify(given);
  const [moved, setMoved] = useState<{ from: string; to: Arrangement }>();
  const arrangement = moved?.from === from ? moved.to : given;
  const folderById = new Map(folders.map((folder) => [folder.id, folder]));
  const feedById = new Map(
    [...feeds, ...folders.flatMap((folder) => folder.feeds)].map((feed) => [
      feed.id,
      feed,
    ]),
  );
  const folderOf = (feedId: string): string | null =>
    arrangement.folders.find((folder) => folder.feedIds.includes(feedId))?.id ??
    null;
  const feedIdsOf = (folderId: string | null): string[] =>
    folderId == null
      ? arrangement.looseIds
      : (arrangement.folders.find((folder) => folder.id === folderId)
          ?.feedIds ?? []);

  const [dragged, setDragged] = useState<{
    key: string;
    target: Target | null;
  }>();
  const sensors = useSensors(
    // Moved a little before it counts as a drag, so that a click stays one.
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    // Held before it counts, so that the list can still be scrolled.
    useSensor(TouchSensor, {
      activationConstraint: { delay: 250, tolerance: 6 },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    }),
  );

  // Where the dragged feed would go, being over what it is over. Null when
  // that is among the feeds it is with, which the list itself shows.
  function targetOf({ active, over }: DragMoveEvent): Target | null {
    if (over == null || parsed(active.id).kind !== "feed") {
      return null;
    }
    const origin = folderOf(parsed(active.id).id);
    const on = parsed(over.id);
    const folderId =
      on.kind === "folder"
        ? on.id
        : on.kind === "feed"
          ? folderOf(on.id)
          : null;
    if (folderId === origin) {
      return null;
    }
    const at = active.rect.current.translated;
    return {
      folderId,
      feedId: on.kind === "feed" ? on.id : null,
      after:
        at != null &&
        at.top + at.height / 2 > over.rect.top + over.rect.height / 2,
    };
  }

  function drop(event: DragEndEvent) {
    setDragged(undefined);
    const { active, over } = event;
    if (over == null || active.id === over.id) {
      return;
    }
    const item = parsed(active.id);
    const on = parsed(over.id);
    if (item.kind === "folder") {
      const ids = arrangement.folders.map((folder) => folder.id);
      const next = arrayMove(ids, ids.indexOf(item.id), ids.indexOf(on.id));
      setMoved({
        from,
        to: {
          ...arrangement,
          folders: next.flatMap(
            (folderId) =>
              arrangement.folders.find((folder) => folder.id === folderId) ??
              [],
          ),
        },
      });
      send({ intent: "reorder", folderIds: next.join(",") });
      return;
    }
    const origin = folderOf(item.id);
    const target = targetOf(event);
    let folderId: string | null;
    let feedIds: string[];
    if (target != null) {
      // Into another folder, or out of one.
      folderId = target.folderId;
      feedIds = feedIdsOf(folderId).slice();
      const beside =
        target.feedId == null ? -1 : feedIds.indexOf(target.feedId);
      feedIds.splice(
        beside === -1 ? feedIds.length : beside + (target.after ? 1 : 0),
        0,
        item.id,
      );
    } else if (on.kind === "feed") {
      // Among the feeds it is with.
      folderId = origin;
      const ids = feedIdsOf(origin);
      feedIds = arrayMove(ids, ids.indexOf(item.id), ids.indexOf(on.id));
    } else {
      return;
    }
    const placed = (inFolder: string | null, ids: string[]) =>
      inFolder === folderId
        ? feedIds
        : ids.filter((feedId) => feedId !== item.id);
    setMoved({
      from,
      to: {
        folders: arrangement.folders.map((folder) => ({
          id: folder.id,
          feedIds: placed(folder.id, folder.feedIds),
        })),
        looseIds: placed(null, arrangement.looseIds),
      },
    });
    send({
      intent: "arrangeFeeds",
      folderId: folderId ?? "",
      feedIds: feedIds.join(","),
    });
  }

  function mark(event: DragMoveEvent) {
    const next = targetOf(event);
    setDragged((current) =>
      current != null && sameTarget(current.target, next)
        ? current
        : { key: String(event.active.id), target: next },
    );
  }

  const target = dragged?.target ?? null;
  const markOf = (feedId: string): DropMark | undefined =>
    target?.feedId === feedId ? (target.after ? "after" : "before") : undefined;
  const feedRows = (ids: string[]) => (
    <SortableContext
      items={ids.map(feedKey)}
      strategy={verticalListSortingStrategy}
    >
      {ids.map((feedId) => {
        const feed = feedById.get(feedId);
        return feed == null ? null : (
          <Sortable key={feedId} id={feedKey(feedId)}>
            {(handle) => (
              <Row
                to={routes.feeds.detail(feed.id)}
                handle={handle}
                icon={<FeedAvatar feed={feed} size="xs" />}
                label={feed.title}
                count={feed.unreadCount}
                muted={feed.paused}
                drop={markOf(feed.id)}
              />
            )}
          </Sortable>
        );
      })}
    </SortableContext>
  );
  const draggedFeedId =
    dragged != null && parsed(dragged.key).kind === "feed"
      ? parsed(dragged.key).id
      : null;

  return (
    <DndContext
      id={id}
      sensors={sensors}
      collisionDetection={collision}
      // The place to drop a feed out of its folder appears once one is
      // dragged.
      measuring={{ droppable: { strategy: MeasuringStrategy.Always } }}
      onDragStart={({ active }) =>
        setDragged({ key: String(active.id), target: null })
      }
      // On every move, not only on coming over another row: which side of a
      // row the feed would go changes while it stays over that row.
      onDragMove={mark}
      onDragOver={mark}
      onDragCancel={() => setDragged(undefined)}
      onDragEnd={drop}
    >
      <SortableContext
        items={arrangement.folders.map((folder) => folderKey(folder.id))}
        strategy={verticalListSortingStrategy}
      >
        {arrangement.folders.map(({ id: folderId, feedIds }) => {
          const folder = folderById.get(folderId);
          if (folder == null) {
            return null;
          }
          const collapsed = isCollapsed(folder);
          return (
            <Sortable key={folderId} id={folderKey(folderId)}>
              {(handle) => (
                <>
                  <Row
                    to={routes.folders.detail(folder.id)}
                    handle={handle}
                    label={folder.name}
                    count={folder.feeds.reduce(
                      (sum, feed) => sum + feed.unreadCount,
                      0,
                    )}
                    drop={
                      target?.folderId === folderId && target.feedId == null
                        ? "into"
                        : undefined
                    }
                    icon={
                      <button
                        type="button"
                        className={classes.toggle}
                        data-expanded={!collapsed || undefined}
                        aria-expanded={!collapsed}
                        aria-label={translate(
                          collapsed ? "expandFolder" : "collapseFolder",
                        )}
                        onClick={(event) => {
                          // The row is a link, and this is not where it
                          // leads.
                          event.preventDefault();
                          event.stopPropagation();
                          void collapsing.submit(
                            {
                              folderId: folder.id,
                              collapsed: String(!collapsed),
                            },
                            { method: "post", action: routes.preferences },
                          );
                        }}
                      >
                        <IconChevronRight
                          size={14}
                          className={classes.chevron}
                        />
                        <IconFolder size={16} className={classes.folder} />
                      </button>
                    }
                  />
                  {!collapsed && (
                    <div className={classes.nested}>{feedRows(feedIds)}</div>
                  )}
                </>
              )}
            </Sortable>
          );
        })}
      </SortableContext>
      {feedRows(arrangement.looseIds)}
      {draggedFeedId != null && folderOf(draggedFeedId) != null && (
        <LooseZone
          label={translate("outOfFolder")}
          over={
            target != null && target.folderId == null && target.feedId == null
          }
        />
      )}
    </DndContext>
  );
}

function sameTarget(one: Target | null, other: Target | null): boolean {
  return (
    one?.folderId === other?.folderId &&
    one?.feedId === other?.feedId &&
    one?.after === other?.after &&
    (one == null) === (other == null)
  );
}

// What the dragged row is taken to be over. A folder is put among folders. A
// feed is over the feed under the pointer, or else over the folder under it
// (its own row, or the room around its feeds), or the place out of folders.
const collision: CollisionDetection = (args) => {
  const only = (kinds: string[]) =>
    args.droppableContainers.filter((container) =>
      kinds.includes(parsed(container.id).kind),
    );
  if (parsed(args.active.id).kind === "folder") {
    return closestCenter({ ...args, droppableContainers: only(["folder"]) });
  }
  // With the keyboard there is no pointer: the nearest row.
  if (args.pointerCoordinates == null) {
    return closestCenter({
      ...args,
      droppableContainers: only(["feed", "loose"]),
    });
  }
  const under = pointerWithin(args);
  const feed = under.find((hit) => parsed(hit.id).kind === "feed");
  return feed == null ? under.slice(0, 1) : [feed];
};

// Where a feed is dropped to take it out of its folder, after the feeds in
// none.
function LooseZone(props: { label: string; over: boolean }) {
  const { setNodeRef } = useDroppable({ id: looseZoneId });
  return (
    <div
      ref={setNodeRef}
      className={classes.looseZone}
      data-over={props.over || undefined}
    >
      {props.label}
    </div>
  );
}

// What makes an element the part a row is dragged by.
type SortableHandle = HTMLAttributes<HTMLElement> & {
  ref: (element: HTMLElement | null) => void;
};

// How long after a row is dropped a click on it is still the drop's.
const clickAfterDropMs = 100;

function Sortable(props: {
  id: string;
  children: (handle: SortableHandle) => ReactNode;
}) {
  const sortable = useSortable({ id: props.id });
  // Letting go of a dragged row ends in a click on it, which is not one the
  // row was meant to get.
  const wasDragged = useRef(false);
  const { isDragging } = sortable;
  useEffect(() => {
    if (isDragging) {
      wasDragged.current = true;
      return;
    }
    const timer = setTimeout(() => {
      wasDragged.current = false;
    }, clickAfterDropMs);
    return () => clearTimeout(timer);
  }, [isDragging]);
  return (
    <div
      ref={sortable.setNodeRef}
      onClickCapture={(event) => {
        if (wasDragged.current) {
          event.preventDefault();
          event.stopPropagation();
        }
      }}
      style={{
        transform: CSS.Translate.toString(sortable.transform),
        transition: sortable.transition,
        position: "relative",
        zIndex: sortable.isDragging ? 1 : undefined,
        opacity: sortable.isDragging ? 0.7 : undefined,
      }}
    >
      {props.children({
        ...sortable.attributes,
        ...sortable.listeners,
        ref: sortable.setActivatorNodeRef,
      })}
    </div>
  );
}

function Row(props: {
  to: string;
  handle: SortableHandle;
  icon: ReactNode;
  label: string;
  count: number;
  muted?: boolean;
  drop: DropMark | undefined;
}) {
  const { pathname } = useLocation();
  const format = useFormatter();
  const { ref, ...handle } = props.handle;
  return (
    <div
      ref={ref}
      {...handle}
      className={classes.handle}
      data-drop={props.drop}
    >
      <Link
        to={props.to}
        className={classes.item}
        data-active={pathname === props.to || undefined}
        data-muted={props.muted || undefined}
        aria-current={pathname === props.to ? "page" : undefined}
        // Dragged as a row, not as a link to be dropped elsewhere.
        draggable={false}
      >
        <span className={classes.icon}>{props.icon}</span>
        <span className={classes.label}>{props.label}</span>
        {props.count > 0 && (
          <span className={classes.count}>{format.number(props.count)}</span>
        )}
      </Link>
    </div>
  );
}
