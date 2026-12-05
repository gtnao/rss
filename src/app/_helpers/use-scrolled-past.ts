import { type RefObject, useEffect, useRef, useState } from "react";

// Whether the element has scrolled out of view above. Attach the ref to the
// element.
export function useScrolledPast<Element extends HTMLElement>(): [
  RefObject<Element | null>,
  boolean,
] {
  const element = useRef<Element>(null);
  const [past, setPast] = useState(false);
  useEffect(() => {
    if (element.current == null) {
      return;
    }
    const observer = new IntersectionObserver(([entry]) => {
      if (entry != null) {
        setPast(!entry.isIntersecting && entry.boundingClientRect.top < 0);
      }
    });
    observer.observe(element.current);
    return () => observer.disconnect();
  }, []);
  return [element, past];
}
