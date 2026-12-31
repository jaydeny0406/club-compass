"use client";
import { useEffect, useRef, type CSSProperties, type MouseEvent, type ReactNode, type RefObject } from "react";
import { Icon } from "./icon";

type DialogRef = RefObject<HTMLDialogElement | null>;

/**
 * A window on top of the page. Render it only while it is open, so a form in it always starts fresh.
 * Escape and ref.current.close() close it, and then the browser puts the focus back on the button
 * that opened it.
 */
export function Dialog({
  ref,
  labelledBy,
  startAtTop,
  step,
  onClose,
  closeOutside,
  style,
  className = "",
  children,
}: {
  ref: DialogRef;
  /** The id of its heading. */
  labelledBy: string;
  /** For a window to read first: the focus starts at the heading. Its first button could be out of sight on a phone. */
  startAtTop?: boolean;
  /** For a window with several pages: the focus goes to the page that just appeared. */
  step?: string;
  onClose: () => void;
  /** A click next to the window closes it too. Not for forms, where the answers would be gone. */
  closeOutside?: boolean;
  style?: CSSProperties;
  /** Needs a width, and no padding: a click on the padding would count as one next to the window. */
  className?: string;
  children: ReactNode;
}) {
  const shownStep = useRef(step);
  /** Whether a click started here since the window, or its page, appeared. */
  const clicked = useRef(false);
  useEffect(() => {
    const dialog = ref.current!;
    if (!dialog.open) {
      dialog.showModal();
      if (startAtTop) dialog.querySelector("h2")?.focus();
    }
    if (shownStep.current === step) return;
    shownStep.current = step;
    clicked.current = false;
    (dialog.querySelector<HTMLElement>("input:not([type=hidden])") ?? dialog.querySelector("h2"))?.focus();
  }, [ref, startAtTop, step]);

  /** The first click of a double click opened this. The second one mustn't close it, or press what is there now. */
  function skipSecondClick(e: MouseEvent) {
    if (e.type === "mousedown" && e.detail === 1) clicked.current = true;
    if (e.detail < 2 || clicked.current) return;
    e.preventDefault();
    e.stopPropagation();
  }

  return (
    <dialog
      ref={ref}
      aria-labelledby={labelledBy}
      onClose={onClose}
      onMouseDownCapture={skipSecondClick}
      onClickCapture={skipSecondClick}
      onClick={closeOutside ? (e) => (e.target === e.currentTarget ? e.currentTarget.close() : undefined) : undefined}
      style={style}
      className={`m-auto max-h-[calc(100dvh-1.5rem)] max-w-[calc(100vw-1.5rem)] overflow-y-auto rounded-2xl bg-surface text-base text-ink shadow-xl backdrop:bg-ink/55 ${className}`}
    >
      {children}
    </dialog>
  );
}

/** The X in the corner. It comes last in the window, so that the focus starts at the content. */
export function DialogClose({ dialog }: { dialog: DialogRef }) {
  return (
    <button
      type="button"
      onClick={() => dialog.current?.close()}
      className="absolute top-3.5 right-3.5 grid size-10 place-items-center rounded-lg text-lg text-ink-muted hover:bg-canvas hover:text-ink"
    >
      <Icon name="close" />
      <span className="sr-only">Close</span>
    </button>
  );
}
