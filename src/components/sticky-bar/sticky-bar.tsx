import type { ReactNode } from "react";
import classes from "./sticky-bar.module.css";

type Props = { children: ReactNode };

// A bar that stays at the top of the page while it scrolls, and shows what
// passes under it as through frosted glass.
export function StickyBar({ children }: Props) {
  return <div className={classes.bar}>{children}</div>;
}
