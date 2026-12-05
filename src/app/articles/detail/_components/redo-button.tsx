import { Loader } from "@mantine/core";
import { IconRefresh } from "@tabler/icons-react";
import classes from "../page.module.css";

type Props = {
  label: string;
  pending: boolean;
  onClick: () => void;
};

// Has what was made of the article (its translation, its summary) made
// again: with another model, or other instructions, since it was made.
export function RedoButton({ label, pending, onClick }: Props) {
  return (
    <button
      type="button"
      className={classes.redo}
      disabled={pending}
      onClick={onClick}
    >
      {pending ? <Loader size={10} /> : <IconRefresh size={12} />}
      {label}
    </button>
  );
}
