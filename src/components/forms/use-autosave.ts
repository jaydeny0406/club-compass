import { useCallback, useEffect, useRef, useState } from "react";
import { CONNECTION_ERROR } from "@/lib/activities/errors";

export type SaveStatus =
  | { kind: "idle" }
  | { kind: "saving" }
  | { kind: "saved" }
  | { kind: "incomplete"; message: string }
  | { kind: "error"; message: string };

type Errors = Record<string, string>;

type Options<Values> = {
  /** The row to change, or null for a new one. */
  initialId: string | null;
  /** What the form says, or null when it is gone already. */
  read: () => Values | null;
  /** What is missing or wrong, if the browser can tell. Otherwise the server's answer says so. */
  validate?: (values: Values) => Errors;
  save: (id: string | null, values: Values) => Promise<{ ok: true; id?: string } | { ok: false; message?: string; errors?: Errors }>;
  /** The last change couldn't be saved, and the form is closed by now. */
  onLost?: (message: string) => void;
};

const PAUSE_MS = 1000;

/**
 * Saves one row by itself: after a pause in typing, and when its form is closed. The first save makes
 * a new row, the next ones change it. Answers that are missing are only marked once the person presses
 * "Done", so half-typed rows aren't covered in red.
 */
export function useAutosave<Values>(options: Options<Values>) {
  const [id, setId] = useState(options.initialId);
  const [status, setStatus] = useState<SaveStatus>({ kind: "idle" });
  const [errors, setErrors] = useState<Errors>({});
  const current = useRef({ options, id: options.initialId, errors: {} as Errors, values: null as Values | null });
  /** Something changed that isn't saved yet. */
  const changed = useRef(false);
  const closed = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const running = useRef<Promise<boolean>>(undefined);

  // After every change, once the page shows it. The form may be gone when its answers are needed.
  useEffect(() => {
    current.current.options = options;
    if (changed.current) current.current.values = options.read() ?? current.current.values;
  });

  /** Saves now, one save after the other. Resolves with whether everything is saved. */
  const flush = useCallback(async (): Promise<boolean> => {
    clearTimeout(timer.current);
    while (running.current) await running.current;
    const row = current.current;
    if (!changed.current && row.id) return true;
    const values = row.options.read() ?? row.values;
    if (values === null) return false;

    running.current = (async () => {
      row.errors = row.options.validate?.(values) ?? {};
      const problem = Object.values(row.errors)[0];
      if (problem) {
        setStatus({ kind: "incomplete", message: problem });
        return false;
      }
      setStatus({ kind: "saving" });
      changed.current = false;
      const result = await row.options.save(row.id, values).catch(() => ({ ok: false as const, message: CONNECTION_ERROR, errors: undefined }));
      if (result.ok) {
        row.id = result.id ?? row.id;
        setId(row.id);
        setErrors({});
        setStatus({ kind: "saved" });
        return true;
      }
      changed.current = true;
      row.errors = result.errors ?? {};
      if (result.message) setStatus({ kind: "error", message: result.message });
      else setStatus({ kind: "incomplete", message: Object.values(row.errors)[0] ?? CONNECTION_ERROR });
      if (closed.current && result.message) row.options.onLost?.(result.message);
      return false;
    })();
    try {
      return await running.current;
    } finally {
      running.current = undefined;
    }
  }, []);

  /** Call this after every change. */
  const schedule = useCallback(() => {
    changed.current = true;
    setStatus({ kind: "idle" });
    clearTimeout(timer.current);
    timer.current = setTimeout(() => void flush(), PAUSE_MS);
  }, [flush]);

  useEffect(() => {
    closed.current = false;
    const warn = (event: BeforeUnloadEvent) => {
      if (changed.current) event.preventDefault();
    };
    window.addEventListener("beforeunload", warn);
    return () => {
      window.removeEventListener("beforeunload", warn);
      closed.current = true;
      clearTimeout(timer.current);
      if (changed.current) void flush();
    };
  }, [flush]);

  /** Saves now, and marks what is missing. Resolves with whether it is saved. */
  const finish = useCallback(async () => {
    const saved = await flush();
    if (!saved) setErrors({ ...current.current.errors });
    return saved;
  }, [flush]);

  /** Forgets what isn't saved yet. Resolves with the row that has to be deleted, if there is one by now. */
  const discard = useCallback(async () => {
    clearTimeout(timer.current);
    while (running.current) await running.current;
    changed.current = false;
    return current.current.id;
  }, []);

  return { id, status, errors, schedule, finish, discard, hasChanges: () => changed.current };
}

export function saveStatusText(status: SaveStatus): { text: string; tone: string } {
  switch (status.kind) {
    case "saving":
      return { text: "Saving…", tone: "text-ink-muted" };
    case "saved":
      return { text: "Saved", tone: "text-success" };
    case "incomplete":
      return { text: `Not saved yet: ${status.message}`, tone: "text-warning" };
    case "error":
      return { text: `Couldn't save. ${status.message}`, tone: "text-danger" };
    default:
      return { text: "Changes save automatically.", tone: "text-ink-muted" };
  }
}
