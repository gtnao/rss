import type { ReactNode } from "react";
import classes from "./page-container.module.css";

type Props = {
  // What the page holds: text to read, a list to scan, or a form.
  width?: "reading" | "list" | "form";
  children: ReactNode;
};

export function PageContainer({ width = "list", children }: Props) {
  return (
    <div className={classes.container} data-width={width}>
      {children}
    </div>
  );
}
