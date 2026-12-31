import { useCallback, useEffect, useRef } from "react";

/**
 * A form that opens in the place of its button takes the button away, and with it the spot where
 * someone with a keyboard or a screen reader was. Call the function together with the change, with
 * the id of the element where it goes on. That element may only appear with the change. Someone who
 * has gone on to something else by then stays there.
 */
export function useFocusAfter() {
  const next = useRef<string | null>(null);
  useEffect(() => {
    const element = next.current && document.getElementById(next.current);
    if (!element) return;
    next.current = null;
    // Nowhere, only somewhere around it, or on a button that can't be pressed anymore.
    const here = document.activeElement;
    if (!here || here.contains(element) || here.matches(":disabled")) element.focus();
  });
  return useCallback((id: string) => {
    next.current = id;
  }, []);
}
