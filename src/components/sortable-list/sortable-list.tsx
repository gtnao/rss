import {
  closestCenter,
  DndContext,
  type DragEndEvent,
  KeyboardSensor,
  PointerSensor,
  TouchSensor,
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
import {
  type HTMLAttributes,
  type ReactNode,
  useEffect,
  useId,
  useRef,
  useState,
} from "react";

// What makes an element the part an item is dragged by.
export type SortableHandle = HTMLAttributes<HTMLElement> & {
  ref: (element: HTMLElement | null) => void;
};

type Props<Item extends { id: string }> = {
  items: Item[];
  // Called with every id, in the order the items were put in.
  onReorder: (ids: string[]) => void;
  children: (item: Item, handle: SortableHandle) => ReactNode;
};

// A list whose items are put in order by dragging them, with a pointer, a
// finger held down, or the keyboard.
export function SortableList<Item extends { id: string }>({
  items,
  onReorder,
  children,
}: Props<Item>) {
  const id = useId();
  // The order as dragged, shown until the items come back in it. Forgotten
  // when the items themselves change.
  const given = items.map((item) => item.id).join(",");
  const [moved, setMoved] = useState<{ from: string; ids: string[] }>();
  const ids = moved?.from === given ? moved.ids : items.map((item) => item.id);
  const byId = new Map(items.map((item) => [item.id, item]));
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
  function drop({ active, over }: DragEndEvent) {
    if (over == null || active.id === over.id) {
      return;
    }
    const next = arrayMove(
      ids,
      ids.indexOf(String(active.id)),
      ids.indexOf(String(over.id)),
    );
    setMoved({ from: given, ids: next });
    onReorder(next);
  }
  return (
    <DndContext
      id={id}
      sensors={sensors}
      collisionDetection={closestCenter}
      onDragEnd={drop}
    >
      <SortableContext items={ids} strategy={verticalListSortingStrategy}>
        {ids.map((itemId) => {
          const item = byId.get(itemId);
          return item == null ? null : (
            <SortableItem key={itemId} id={itemId}>
              {(handle) => children(item, handle)}
            </SortableItem>
          );
        })}
      </SortableContext>
    </DndContext>
  );
}

// How long after an item is dropped a click on it is still the drop's.
const clickAfterDropMs = 100;

function SortableItem(props: {
  id: string;
  children: (handle: SortableHandle) => ReactNode;
}) {
  const sortable = useSortable({ id: props.id });
  // Letting go of a dragged item ends in a click on it, which is not one the
  // item was meant to get.
  const dragged = useRef(false);
  const { isDragging } = sortable;
  useEffect(() => {
    if (isDragging) {
      dragged.current = true;
      return;
    }
    const timer = setTimeout(() => {
      dragged.current = false;
    }, clickAfterDropMs);
    return () => clearTimeout(timer);
  }, [isDragging]);
  return (
    <div
      ref={sortable.setNodeRef}
      onClickCapture={(event) => {
        if (dragged.current) {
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
