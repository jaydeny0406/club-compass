import { startTransition, use, useEffect, useState, type ReactNode } from "react";
import { act, fireEvent, render } from "@testing-library/react";

/**
 * Shows a page that is loaded again the way Next does it: an action gives its answer first, and the new
 * page comes a moment later. Until then, the old one stays on the screen.
 */
export function showPage<Data>(first: Data, page: (data: Data) => ReactNode) {
  let shown = first;
  let show: (next: Data | Promise<Data>) => void;
  let deliver: (data: Data) => void;
  function Page() {
    const [data, setData] = useState<Data | Promise<Data>>(first);
    useEffect(() => {
      show = (next) => startTransition(() => setData(next));
    }, []);
    return page(data instanceof Promise ? use(data) : data);
  }
  render(<Page />);
  return {
    /** What an action does. */
    reload: () => show(new Promise((resolve) => (deliver = resolve))),
    arrive: (data: Data) => act(async () => deliver((shown = data))),
    /** What a new address does while a page is on its way: Next stops waiting for it, and loads it again later. */
    stopWaiting: () => act(async () => show(shown)),
  };
}

/** A click while a new page is on its way. userEvent doesn't wait for React then, and the page would never arrive. */
export const press = (button: HTMLElement) => act(async () => void fireEvent.click(button));
