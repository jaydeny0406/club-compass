import { useRef } from "react";
import { act, render, renderHook, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { saveStatusText, useAutosave } from "@/components/forms/use-autosave";

type Result = Awaited<ReturnType<Parameters<typeof useAutosave<string>>[0]["save"]>>;
const save = vi.fn<(id: string | null, name: string) => Promise<Result>>();
const remove = vi.fn<(id: string) => Promise<{ ok: true } | { ok: false; message?: string }>>();
const lost = vi.fn();

function NameForm({ id }: { id: string | null }) {
  const input = useRef<HTMLInputElement>(null);
  const row = useAutosave<string>({
    initialId: id,
    read: () => input.current && input.current.value,
    validate: (name): Record<string, string> => (name ? {} : { name: "Enter a name." }),
    save,
    remove,
    onLost: lost,
  });
  return (
    <form onChange={row.schedule}>
      <input aria-label="Name" ref={input} aria-invalid={Boolean(row.errors.name)} />
      <p role="status">{saveStatusText(row.status).text}</p>
      <button type="button" onClick={() => void row.finish()}>
        Done
      </button>
      <button type="button" onClick={() => void row.discard()}>
        Discard
      </button>
      <output>{row.id}</output>
    </form>
  );
}

/** Lets a test decide when a save is done. */
function slowSaves() {
  const waiting: ((result: Result) => void)[] = [];
  save.mockImplementation(() => new Promise((resolve) => waiting.push(resolve)));
  return (result: Result) => act(async () => waiting.shift()!(result));
}

beforeEach(() => {
  save.mockReset().mockResolvedValue({ ok: true, id: "r1" });
  remove.mockReset().mockResolvedValue({ ok: true });
  lost.mockReset();
});

describe("a form that saves by itself", () => {
  it("makes a row after a pause, and changes that row from then on", async () => {
    const user = userEvent.setup();
    render(<NameForm id={null} />);
    await user.type(screen.getByLabelText("Name"), "Chess");
    expect(save).not.toHaveBeenCalled();
    expect(await screen.findByText("Saved", {}, { timeout: 3000 })).toBeInTheDocument();
    expect(save.mock.calls).toEqual([[null, "Chess"]]);
    await user.type(screen.getByLabelText("Name"), "!");
    await waitFor(() => expect(save.mock.calls).toEqual([[null, "Chess"], ["r1", "Chess!"]]), { timeout: 3000 });
  });

  it("only marks what is missing after Done", async () => {
    const user = userEvent.setup();
    render(<NameForm id={null} />);
    const name = screen.getByLabelText("Name");
    await user.type(name, "a{Backspace}");
    expect(await screen.findByText("Not saved yet: Enter a name.", {}, { timeout: 3000 })).toBeInTheDocument();
    expect(name).toBeValid();
    await user.click(screen.getByRole("button", { name: "Done" }));
    expect(name).toBeInvalid();
    expect(save).not.toHaveBeenCalled();
  });

  it("saves one after the other, so a new row is never made twice", async () => {
    const answer = slowSaves();
    const user = userEvent.setup();
    render(<NameForm id={null} />);
    const done = screen.getByRole("button", { name: "Done" });
    await user.type(screen.getByLabelText("Name"), "Chess");
    await user.click(done);
    await user.click(done);
    // Typed while the first save is on its way.
    await user.type(screen.getByLabelText("Name"), " Club");
    await user.click(done);
    expect(save.mock.calls).toEqual([[null, "Chess"]]);
    await answer({ ok: true, id: "r1" });
    expect(save.mock.calls).toEqual([[null, "Chess"], ["r1", "Chess Club"]]);
    await answer({ ok: true, id: "r1" });
    expect(screen.getByText("Saved")).toBeInTheDocument();
    expect(save).toHaveBeenCalledTimes(2);
  });

  it("keeps trying to save what didn't work", async () => {
    save.mockRejectedValueOnce(new Error("offline"));
    const user = userEvent.setup();
    render(<NameForm id="r1" />);
    await user.type(screen.getByLabelText("Name"), "Chess");
    await user.click(screen.getByRole("button", { name: "Done" }));
    expect(screen.getByText(/^Couldn't save. We couldn't reach the server/)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Done" }));
    expect(screen.getByText("Saved")).toBeInTheDocument();
    expect(save.mock.calls).toEqual([["r1", "Chess"], ["r1", "Chess"]]);
  });

  it("saves the last change when it is closed during the pause", async () => {
    const user = userEvent.setup();
    const { unmount } = render(<NameForm id="r1" />);
    await user.type(screen.getByLabelText("Name"), "Chess");
    unmount();
    await waitFor(() => expect(save.mock.calls).toEqual([["r1", "Chess"]]));
    expect(lost).not.toHaveBeenCalled();
  });

  it("also when another save is still on its way, and says when that didn't work", async () => {
    const answer = slowSaves();
    const user = userEvent.setup();
    const { unmount } = render(<NameForm id={null} />);
    await user.type(screen.getByLabelText("Name"), "Chess");
    await user.click(screen.getByRole("button", { name: "Done" }));
    await user.type(screen.getByLabelText("Name"), " Club");
    unmount();
    await answer({ ok: true, id: "r1" });
    expect(save.mock.calls).toEqual([[null, "Chess"], ["r1", "Chess Club"]]);
    await answer({ ok: false, message: "It is gone." });
    expect(lost.mock.calls).toEqual([["Your last change wasn’t saved. It is gone."]]);
  });

  it("waits for the last answer when everything was sent already", async () => {
    const answer = slowSaves();
    const user = userEvent.setup();
    const { unmount } = render(<NameForm id="r1" />);
    await user.type(screen.getByLabelText("Name"), "Chess");
    await user.click(screen.getByRole("button", { name: "Done" }));
    unmount();
    expect(lost).not.toHaveBeenCalled();
    await answer({ ok: false, errors: { name: "This name is taken." } });
    expect(lost.mock.calls).toEqual([["Your last change wasn’t saved. This name is taken."]]);
    expect(save).toHaveBeenCalledTimes(1);
  });

  it("says nothing about a save that didn't work when the next one did", async () => {
    const answer = slowSaves();
    const user = userEvent.setup();
    const { unmount } = render(<NameForm id={null} />);
    await user.type(screen.getByLabelText("Name"), "Chess");
    await user.click(screen.getByRole("button", { name: "Done" }));
    await user.type(screen.getByLabelText("Name"), " Club");
    unmount();
    await answer({ ok: false, message: "Busy." });
    await answer({ ok: true, id: "r1" });
    expect(save.mock.calls).toEqual([[null, "Chess"], [null, "Chess Club"]]);
    expect(lost).not.toHaveBeenCalled();
  });

  it("saves nothing when it is closed without a change", async () => {
    render(<NameForm id={null} />).unmount();
    render(<NameForm id="r1" />).unmount();
    await act(async () => {});
    expect(save).not.toHaveBeenCalled();
    expect(lost).not.toHaveBeenCalled();
  });

  it("says so when it is closed with something missing", async () => {
    const user = userEvent.setup();
    const { unmount } = render(<NameForm id="r1" />);
    await user.type(screen.getByLabelText("Name"), "a{Backspace}");
    unmount();
    await waitFor(() => expect(lost.mock.calls).toEqual([["Your last change wasn’t saved. Enter a name."]]));
    expect(save).not.toHaveBeenCalled();
  });

  it("asks before the tab is closed with something unsaved", async () => {
    const user = userEvent.setup();
    render(<NameForm id="r1" />);
    const leave = () => !window.dispatchEvent(new Event("beforeunload", { cancelable: true }));
    expect(leave()).toBe(false);
    await user.type(screen.getByLabelText("Name"), "Chess");
    expect(leave()).toBe(true);
    await user.click(screen.getByRole("button", { name: "Done" }));
    expect(leave()).toBe(false);
  });

  it("can forget a new row, and deletes the one that was made in the meantime", async () => {
    const answer = slowSaves();
    let text = "Chess";
    const { result, unmount } = renderHook(() => useAutosave<string>({ initialId: null, read: () => text, save, remove, onLost: lost }));
    act(() => result.current.schedule());
    act(() => void result.current.finish());
    text = "Chess Club";
    act(() => result.current.schedule());
    const gone = result.current.discard();
    await answer({ ok: true, id: "r7" });
    expect(await gone).toBe(true);
    expect(remove.mock.calls).toEqual([["r7"]]);
    unmount();
    await act(async () => {});
    expect(save.mock.calls).toEqual([[null, "Chess"]]);
    expect(lost).not.toHaveBeenCalled();
  });

  it("deletes a new row only once, and says when that didn't work", async () => {
    let answer!: (result: { ok: false; message: string }) => void;
    remove.mockImplementation(() => new Promise((resolve) => (answer = resolve)));
    const user = userEvent.setup();
    const { unmount } = render(<NameForm id={null} />);
    const name = screen.getByLabelText("Name");
    const discard = screen.getByRole("button", { name: "Discard" });
    await user.type(name, "Chess");
    await user.click(screen.getByRole("button", { name: "Done" }));
    await user.dblClick(discard);
    expect(screen.getByText("Deleting…")).toBeInTheDocument();
    expect(remove.mock.calls).toEqual([["r1"]]);
    await act(async () => answer({ ok: false, message: "Try again." }));
    expect(screen.getByText("Couldn't delete it. Try again.")).toBeInTheDocument();

    // It is still there, so its changes are still saved.
    await user.type(name, "!");
    await user.click(screen.getByRole("button", { name: "Done" }));
    expect(save.mock.lastCall).toEqual(["r1", "Chess!"]);
    // The form can be closed before the answer comes.
    await user.click(discard);
    unmount();
    await act(async () => answer({ ok: false, message: "Try again." }));
    expect(lost.mock.calls).toEqual([["It couldn’t be deleted. Try again."]]);
  });
});
