import { useCallback, useRef, useState } from "react";

/** Tracks an element's width so charts can be drawn at their real size. */
export default function useWidth(initial = 800) {
  const [width, setWidth] = useState(initial);
  const observer = useRef(null);
  // A callback ref follows the element when a component swaps what it renders.
  const ref = useCallback((element) => {
    observer.current?.disconnect();
    if (!element) return;
    setWidth(Math.round(element.getBoundingClientRect().width));
    observer.current = new ResizeObserver(([entry]) =>
      setWidth(Math.round(entry.contentRect.width)),
    );
    observer.current.observe(element);
  }, []);
  return [ref, width];
}
