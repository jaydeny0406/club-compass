import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { Meeting } from "@/lib/activities/schedule";
import { meeting } from "./club-record";
import { press, showPage } from "./new-page";

const saveMock = vi.fn();
const removeMock = vi.fn();
vi.mock("@/features/scheduling/actions", () => ({
  saveMeetingAction: (...args: unknown[]) => saveMock(...args),
  deleteMeetingAction: (...args: unknown[]) => removeMock(...args),
}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }) }));

import { MeetingEditor } from "@/features/scheduling/meeting-editor";

const SAVED = { ok: true, id: "m1", message: "Saved" };
beforeEach(() => {
  saveMock.mockReset().mockResolvedValue(SAVED);
  removeMock.mockReset();
});

/** With the next question of the page below it. */
const editor = (meetings: Meeting[]) => (
  <>
    <MeetingEditor schoolSlug="nnhs" activityId="a1" meetings={meetings} yearStart="2026-08-12" yearEnd="2027-05-28" />
    <textarea aria-label="Anything else about the schedule?" />
  </>
);
const show = (meetings: Meeting[] = []) => render(editor(meetings));
const PRACTICE = meeting({ title: "Practice" });
const BUILD = meeting({ id: "m2", title: "Build sessions", weekdays: [4] });
const button = (name: string) => screen.getByRole("button", { name });
const title = () => screen.getByLabelText("Name (optional)");

/** The questions with a "★ Required" tag. ("Required" is also one of the attendance choices.) */
const mustAnswer = () => screen.queryAllByText("★").map((star) => star.parentElement?.parentElement?.textContent?.split("★")[0]);

describe("the meeting form", () => {
  it("lets a note explain a monthly meeting instead of a day and time", async () => {
    const user = userEvent.setup();
    show();
    const all = ["How often?", "Days", "Start time", "End time"];

    expect(mustAnswer()).toEqual(all);
    await user.click(screen.getByLabelText("Once or twice a month"));
    expect(mustAnswer()).toEqual(all);
    expect(screen.getByRole("group", { name: /Which week of the month/ })).toBeInTheDocument();

    await user.click(screen.getByLabelText(/^Notes/));
    await user.paste("See the announcements for each month's date.");
    expect(mustAnswer()).toEqual(["How often?"]);
    await waitFor(() => expect(saveMock).toHaveBeenCalled(), { timeout: 5_000 });
    expect(saveMock.mock.lastCall?.[3]).toMatchObject({ recurrence_type: "MONTHLY", notes: "See the announcements for each month's date." });

    // A weekly meeting needs its day and time, whatever the notes say. The note isn't lost.
    await user.click(screen.getByLabelText("Every week"));
    expect(mustAnswer()).toEqual(all);
    expect(screen.getByLabelText(/^Notes/)).toHaveValue("See the announcements for each month's date.");
  }, 15_000);

  it("can take back a new meeting that is saved already, and says when that didn't work", async () => {
    removeMock.mockRejectedValueOnce(new Error("offline")).mockResolvedValueOnce({ ok: true, message: "Meeting time removed." });
    const user = userEvent.setup();
    show();
    expect(screen.getByRole("button", { name: "Discard" })).toBeInTheDocument();
    await user.click(screen.getByLabelText(/No regular pattern/));
    await user.click(screen.getByRole("textbox", { name: /How does the schedule vary/ }));
    await user.paste("Ask the sponsor.");
    await user.click(await screen.findByRole("button", { name: "Remove" }, { timeout: 5_000 }));
    expect(await screen.findByText(/^Couldn't delete it\. We couldn't reach the server\./)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Remove" }));
    await waitFor(() => expect(screen.getByRole("button", { name: "+ Add a meeting time" })).toHaveFocus());
    expect(removeMock.mock.calls).toEqual([["nnhs", "a1", "m1"], ["nnhs", "a1", "m1"]]);
    expect(saveMock).toHaveBeenCalledTimes(1);
  }, 15_000);

  it("says what wasn't saved when another meeting is opened", async () => {
    const user = userEvent.setup();
    show([PRACTICE, BUILD]);
    await user.click(button("Edit Practice"));
    await user.click(screen.getByRole("checkbox", { name: "Tue" }));
    await user.click(button("Edit Build sessions"));
    expect(await screen.findByRole("alert")).toHaveTextContent("Your last change wasn’t saved. Choose at least one day.");
    expect(screen.getByRole("checkbox", { name: "Thu" })).toBeChecked();
    expect(saveMock).not.toHaveBeenCalled();
  });

  it("closes at once when the list shows everything already", async () => {
    const user = userEvent.setup();
    show([PRACTICE]);
    await user.click(button("Edit Practice"));
    await user.click(button("Done"));
    expect(screen.queryByRole("form")).not.toBeInTheDocument();
    expect(button("Edit Practice")).toHaveFocus();
    expect(saveMock).not.toHaveBeenCalled();
  });

  describe("while the new list is on its way", () => {
    function showList(...meetings: Meeting[]) {
      const page = showPage(meetings, editor);
      saveMock.mockImplementation(async () => {
        page.reload();
        return SAVED;
      });
      return page;
    }

    it("stays open, so nobody opens the old answers again", async () => {
      const { arrive } = showList(PRACTICE);
      const user = userEvent.setup();
      await user.click(button("Edit Practice"));
      await user.type(title(), " A");
      await press(button("Done"));
      expect(screen.getByRole("form", { name: "Edit meeting time" })).toBeInTheDocument();
      expect(screen.queryByRole("button", { name: /^Edit/ })).not.toBeInTheDocument();
      await arrive([{ ...PRACTICE, title: "Practice A" }]);
      expect(screen.queryByRole("form")).not.toBeInTheDocument();
      expect(button("Edit Practice A")).toHaveFocus();
    });

    it("leaves someone alone who has gone on to the next question", async () => {
      const { arrive } = showList(PRACTICE);
      const user = userEvent.setup();
      await user.click(button("Edit Practice"));
      await user.type(title(), " A");
      await press(button("Done"));
      const next = screen.getByLabelText("Anything else about the schedule?");
      act(() => next.focus());
      await arrive([{ ...PRACTICE, title: "Practice A" }]);
      expect(screen.queryByRole("form")).not.toBeInTheDocument();
      expect(next).toHaveFocus();
    });

    it("can't be opened again either after someone left it for another meeting", async () => {
      const { arrive } = showList(PRACTICE, BUILD);
      const user = userEvent.setup();
      await user.click(button("Edit Practice"));
      await user.type(title(), " A");
      await press(button("Edit Build sessions"));
      expect(button("Saving… Practice")).toBeDisabled();
      await arrive([{ ...PRACTICE, title: "Practice A" }, BUILD]);
      expect(title()).toHaveValue("Build sessions");
      await user.click(button("Edit Practice A"));
      expect(title()).toHaveValue("Practice A");
      expect(saveMock).toHaveBeenCalledOnce();
    });

    it("can't be opened either while the other meeting is being saved too", async () => {
      const { arrive } = showList(PRACTICE, BUILD);
      const user = userEvent.setup();
      await user.click(button("Edit Practice"));
      await user.type(title(), " A");
      await press(button("Edit Build sessions"));
      await act(async () => void fireEvent.change(title(), { target: { value: "Build sessions B" } }));
      await press(button("Done"));
      expect(saveMock).toHaveBeenCalledTimes(2);
      expect(button("Saving… Practice")).toBeDisabled();
      await arrive([
        { ...PRACTICE, title: "Practice A" },
        { ...BUILD, title: "Build sessions B" },
      ]);
      expect(button("Edit Practice A")).toBeEnabled();
      expect(button("Edit Build sessions B")).toBeEnabled();
    });
  });

  it("doesn't close another meeting that was opened right after Done", async () => {
    let answer: (result: typeof SAVED) => void;
    saveMock.mockImplementation(() => new Promise((resolve) => (answer = resolve)));
    const user = userEvent.setup();
    show([PRACTICE, BUILD]);
    await user.click(button("Edit Practice"));
    await user.type(title(), " A");
    await user.click(button("Done"));
    await user.click(button("Edit Build sessions"));
    await act(async () => answer(SAVED));
    expect(title()).toHaveValue("Build sessions");
    expect(screen.getByRole("heading", { name: "Edit meeting time" })).toHaveFocus();
  });
});
