import { SegmentedControl, Tooltip } from "@mantine/core";
import {
  IconLayoutGrid,
  IconLayoutList,
  IconListDetails,
} from "@tabler/icons-react";
import { type ReactNode, useSyncExternalStore } from "react";
import { useRouteLoaderData } from "react-router";
import { useTranslations } from "use-intl";
import type { loader as layoutLoader } from "@/app/layout";
import { type ListLayout, listLayouts } from "@/domain/settings";

// What the reader chose for the while, looking at a list: kept only as long
// as the app stays open, and for every list. Null until they choose, when
// lists are laid out as the settings say.
let chosen: ListLayout | null = null;
const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function useListLayout(): ListLayout {
  const preferred =
    useRouteLoaderData<typeof layoutLoader>("layout")?.listLayout ?? "standard";
  const now = useSyncExternalStore(
    subscribe,
    () => chosen,
    // The server knows nothing of it.
    () => null,
  );
  return now ?? preferred;
}

const icons: Record<ListLayout, ReactNode> = {
  standard: <IconListDetails size={16} />,
  compact: <IconLayoutList size={16} />,
  cards: <IconLayoutGrid size={16} />,
};

// Changes how lists are laid out, for the while.
export function ListLayoutSwitch() {
  const translate = useTranslations("components.articleList.layouts");
  const layout = useListLayout();
  return (
    <SegmentedControl
      size="xs"
      aria-label={translate("label")}
      value={layout}
      onChange={(value) => {
        chosen = listLayouts.find((each) => each === value) ?? null;
        for (const listener of listeners) {
          listener();
        }
      }}
      data={listLayouts.map((each) => ({
        value: each,
        label: (
          <Tooltip label={translate(each)}>
            <span
              role="img"
              aria-label={translate(each)}
              style={{ display: "flex" }}
            >
              {icons[each]}
            </span>
          </Tooltip>
        ),
      }))}
    />
  );
}
