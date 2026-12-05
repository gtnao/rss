import { useEffect } from "react";
import { useRevalidator } from "react-router";

const intervalMs = 2_000;

// Loads the page's data again every few seconds for as long as the condition
// holds.
export function useRefreshWhile(condition: boolean) {
  const { revalidate } = useRevalidator();
  useEffect(() => {
    if (!condition) {
      return;
    }
    const timer = setInterval(() => void revalidate(), intervalMs);
    return () => clearInterval(timer);
  }, [condition, revalidate]);
}
