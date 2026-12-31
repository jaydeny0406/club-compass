import { useCallback, useEffect, useRef, useState } from "react";
import { CONNECTION_ERROR } from "@/lib/activities/errors";

export type SaveStatus =
  | { kind: "idle" }
  | { kind: "saving" }
  | { kind: "saved" }
  | { kind: "incomplete"; message: string }
  | { kind: "error"; message: string }
  | { kind: "deleting" }
  /** It is saved already, and couldn't be deleted again. */
  | { kind: "kept"; message: string };

type Errors = Record<string, string>;
type Refused = { ok: false; message?: string; errors?: Errors };

type Options<Values> = {
  /** The row to change, or null for a new one. */
  initialId: string | null;
  /** What the form says, or null when it is gone already. */
  read: () => Values | null;
  /** What is missing or wrong, if the browser can tell. Otherwise the server's answer says so. */
  validate?: (values: Values) => Errors;
  save: (id: string | null, values: Values) => Promise<{ ok: true; id?: string } | Refused>;
  /** Deletes a new row that is saved by now, for someone who doesn't want it after all. */
  remove: (id: string) => Promise<{ ok: true } | Refused>;
  /** Something didn't work, and the form is closed by now. The page around it has to say so. */
  onLost: (text: string) => void;
};

const PAUSE_MS = 1000;
const noConnection = (): Refused => ({ ok: false, message: CONNECTION_ERROR });

/**
 * Saves one row by itself: after a pause in typing, and when its form is closed. The first save makes
 * a new row, the next ones change it. Answers that are missing are only marked once the person presses
 * "Done", so half-typed rows aren't covered in red.
 */
export function useAutosave<Values>(options: Options<Values>) {
  const [id, setId] = useState(options.initialId);
  const [status, setStatus] = useState<SaveStatus>({ kind: "idle" });
  const [errors, setErrors] = useState<Errors>({});
  const current = useRef({ options, id: options.initialId, errors: {} as Errors, problem: "", values: null as Values | null });
  /** Something changed that isn't saved yet. */
  const changed = useRef(false);
  const closed = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const running = useRef<Promise<boolean>>(undefined);
  /** Someone is throwing the new row away. Stays there once it is gone. */
  const discarding = useRef<Promise<boolean>>(undefined);

  // After every change, once the page shows it. The form may be gone when its answers are needed.
  useEffect(() => {
    current.current.options = options;
    if (changed.current) current.current.values = options.read() ?? current.current.values;
  });

  /** Saves now, one save after the other. Resolves with whether everything is saved. */
  const flush = useCallback(async (): Promise<boolean> => {
    clearTimeout(timer.current);
    if (discarding.current && (await discarding.current)) return true;
    while (running.current) await running.current;
    const row = current.current;
    if (!changed.current && row.id) return true;
    const values = row.options.read() ?? row.values;
    if (values === null) return false;

    const refuse = (kind: "incomplete" | "error", problem: string) => {
      row.problem = problem;
      setStatus({ kind, message: problem });
      return false;
    };
    running.current = (async () => {
      row.errors = row.options.validate?.(values) ?? {};
      const missing = Object.values(row.errors)[0];
      if (missing) return refuse("incomplete", missing);
      setStatus({ kind: "saving" });
      changed.current = false;
      const result = await row.options.save(row.id, values).catch(noConnection);
      if (result.ok) {
        row.id = result.id ?? row.id;
        setId(row.id);
        setErrors({});
        setStatus({ kind: "saved" });
        return true;
      }
      changed.current = true;
      row.errors = result.errors ?? {};
      return result.message ? refuse("error", result.message) : refuse("incomplete", Object.values(row.errors)[0] ?? CONNECTION_ERROR);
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
    /** What isn't saved yet is saved now. If everything was sent already, the last answer counts. */
    const close = async () => {
      closed.current = true;
      clearTimeout(timer.current);
      const saved = changed.current ? await flush() : ((await running.current) ?? true);
      if (!saved) current.current.options.onLost(`Your last change wasn’t saved. ${current.current.problem}`);
    };
    window.addEventListener("beforeunload", warn);
    return () => {
      window.removeEventListener("beforeunload", warn);
      void close();
    };
  }, [flush]);

  /** Saves now, and marks what is missing. Resolves with whether it is saved. */
  const finish = useCallback(async () => {
    const saved = await flush();
    if (!saved) setErrors({ ...current.current.errors });
    return saved;
  }, [flush]);

  /** Someone doesn't want the new row after all. Deletes it if it is saved by now. Resolves with whether it is gone. */
  const discard = useCallback(() => {
    discarding.current ??= (async () => {
      clearTimeout(timer.current);
      while (running.current) await running.current;
      const { id, options } = current.current;
      if (!id) return true;
      setStatus({ kind: "deleting" });
      const result = await options.remove(id).catch(noConnection);
      if (result.ok) return true;
      const message = result.message ?? CONNECTION_ERROR;
      setStatus({ kind: "kept", message });
      if (closed.current) options.onLost(`It couldn’t be deleted. ${message}`);
      discarding.current = undefined;
      return false;
    })();
    return discarding.current;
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
    case "deleting":
      return { text: "Deleting…", tone: "text-ink-muted" };
    case "kept":
      return { text: `Couldn't delete it. ${status.message}`, tone: "text-danger" };
    default:
      return { text: "Changes save automatically.", tone: "text-ink-muted" };
  }
}
