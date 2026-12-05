import { type HotkeyItem, useHotkeys } from "@mantine/hooks";
import { useRouteLoaderData } from "react-router";
import type { loader } from "@/app/layout";

// Whether the reader chose to work the app from the keyboard. Off unless
// chosen: the keys are single letters that change an article's marks, which
// is not to happen to someone who never asked for it.
export function useKeyboardShortcutsEnabled(): boolean {
  return (
    useRouteLoaderData<typeof loader>("layout")?.keyboardShortcuts ?? false
  );
}

// Keys that act on the app, for the reader who chose to use them. Keys typed
// into a field are left alone.
export function useAppHotkeys(hotkeys: HotkeyItem[]): void {
  const enabled = useKeyboardShortcutsEnabled();
  useHotkeys(enabled ? hotkeys : []);
}
