import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { toCalendarClub, type CalendarData, type OwnEvent } from "@/lib/calendar/items";
import { TIME_ZONE, YEAR, meeting, sparseClub } from "./club-record";

const save = vi.fn();
const changeDay = vi.fn();
const remove = vi.fn();
const saveSettings = vi.fn();
vi.mock("@/features/calendar/actions", () => ({
  saveEventAction: (...args: unknown[]) => save(...args),
  changeEventDayAction: (...args: unknown[]) => changeDay(...args),
  deleteEventAction: (...args: unknown[]) => remove(...args),
  saveCalendarSettingsAction: (...args: unknown[]) => saveSettings(...args),
}));
// As in Next, a new address reaches useSearchParams() without loading the page again.
vi.mock("next/navigation", async () => {
  const { useSyncExternalStore } = await import("react");
  const onAddress = (changed: () => void) => {
    window.addEventListener("address", changed);
    return () => window.removeEventListener("address", changed);
  };
  return { useSearchParams: () => new URLSearchParams(useSyncExternalStore(onAddress, () => window.location.search)) };
});

import { CalendarView } from "@/features/calendar/calendar-view";

const replaceState = window.history.replaceState;
beforeAll(() => {
  window.history.replaceState = function (...args) {
    replaceState.apply(this, args);
    window.dispatchEvent(new Event("address"));
  };
});
beforeEach(() => {
  // A Tuesday. Only the date stands still: clicks and waiting work as usual.
  vi.useFakeTimers({ toFake: ["Date"], now: new Date("2027-01-19T18:00:00Z") });
  replaceState.call(window.history, null, "", "/");
  for (const action of [save, changeDay, remove, saveSettings]) action.mockReset().mockResolvedValue({ ok: true });
});
afterEach(() => vi.useRealTimers());

const WORK: OwnEvent = { id: "e1", title: "Work", kind: "WORK", start: "17:00", end: "19:00", date: "2027-01-04", weekdays: [1, 3, 5], until: null, skipped: [], location: "Corner Café" };
const DENTIST: OwnEvent = { ...WORK, id: "e2", title: "Dentist", kind: "OTHER", start: "09:00", end: "10:00", date: "2027-01-23", weekdays: [], location: null };
const KITES = toCalendarClub({ ...sparseClub(), meetings: [meeting({ weekdays: [3], start_time: "16:30:00", end_time: "17:30:00" })] }, TIME_ZONE);
const SCHOOL = [1, 2, 3, 4, 5].map((weekday) => ({ weekday, start: "07:45", end: "15:10" }));

function show(over: Partial<CalendarData> = {}, settings: { showSchool: boolean; hiddenClubs: string[] } = { showSchool: true, hiddenClubs: [] }, isStudent = true) {
  const data = { year: YEAR, events: [WORK, DENTIST], clubs: [KITES], schoolHours: SCHOOL, daysOff: [], ...over };
  render(<CalendarView schoolSlug="nnhs" isStudent={isStudent} timeZone={TIME_ZONE} today="2027-01-19" data={data} settings={settings} />);
  return userEvent.setup();
}
// Every day is there twice: in the grid for wide screens, and in the list for phones.
const day = (name: string, place: "grid" | "list" = "grid") => screen.getAllByRole("region", { name: new RegExp(`^${name}`) })[place === "grid" ? 0 : 1]!;
const eventOn = (name: string, title: RegExp) => within(day(name)).getByRole("button", { name: title });
const dialog = (name: string | RegExp) => within(screen.getByRole("dialog", { name }));
const closed = () => waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
const answers = (data: FormData): Record<string, unknown> => ({ ...Object.fromEntries(data), weekdays: data.getAll("weekdays").map(Number).sort() });
const ONCE = { ok: true, id: "new", days: { date: "2027-01-20", weekdays: [], until: null } };
/** Events save by themselves a second after the last change. */
const PAUSE = { timeout: 3000 };

describe("the week", () => {
  it("shows what overlaps, at exactly which time, on top and with the events themselves", () => {
    show();
    expect(screen.getByRole("region", { name: "1 overlap this week" })).toHaveTextContent("Wednesday, Jan 20, 5:00–5:30 PM: Kite Club and Work are at the same time.");
    expect(eventOn("Wednesday", /^Work/)).toHaveAccessibleName("Work, 5:00–7:00 PM, Corner Café, Overlaps with Kite Club, 5:00–5:30 PM");
    expect(eventOn("Monday", /^Work/)).toHaveAccessibleName("Work, 5:00–7:00 PM, Corner Café");
    expect(within(day("Wednesday", "list")).getByRole("button", { name: /Kite Club.*Overlaps with Work/ })).toHaveTextContent("4:30–5:30 PM");
    expect(day("Monday", "list")).not.toHaveTextContent("Overlaps");
  });
  it("has school from Monday to Friday, but not on a day off", () => {
    show({ daysOff: [{ id: "d1", name: "MLK Day", from: "2027-01-18", to: "2027-01-18" }] });
    for (const place of ["grid", "list"] as const) {
      expect(day("Monday", place)).toHaveTextContent("No school: MLK Day");
      expect(day("Monday", place)).not.toHaveTextContent("7:45 AM");
      expect(day("Tuesday", place)).toHaveTextContent("7:45 AM–3:10 PM");
      expect(day("Saturday", place)).not.toHaveTextContent("7:45 AM");
    }
    expect(within(day("Sunday", "list")).getByText("Nothing planned")).toBeInTheDocument();
  });
  it("goes to other weeks and back to today, and keeps the week in the address", async () => {
    const scroll = vi.spyOn(Element.prototype, "scrollIntoView");
    const user = show();
    await user.click(screen.getByRole("button", { name: "Week after" }));
    expect(screen.getByText("Jan 24–30, 2027")).toBeInTheDocument();
    expect(window.location.search).toBe("?week=2027-01-24");
    expect(scroll).not.toHaveBeenCalled();
    await user.click(screen.getByRole("button", { name: "Today" }));
    expect(screen.getByText("Jan 17–23, 2027")).toBeInTheDocument();
    expect(window.location.search).toBe("");
    // On a phone, today can be far down the list.
    expect(scroll.mock.contexts).toEqual([day("Tuesday", "list")]);
    await user.click(screen.getByRole("button", { name: "Week before" }));
    expect(screen.getByText("Jan 10–16, 2027")).toBeInTheDocument();
    expect(scroll).toHaveBeenCalledOnce();
  });
  it("names the clubs whose times aren't known", () => {
    const varies = meeting({ recurrence_type: "VARIES", weekdays: [], start_time: null, end_time: null });
    const keys = { ...KITES, id: "a2", page: "activities/key-club", name: "Key Club", meetings: [varies] };
    show({ clubs: [KITES, keys] });
    expect(screen.getByText(/Not on your calendar:/).closest("p")).toHaveTextContent("Not on your calendar: Key Club. Its meeting times vary, so check with the club.");
    expect(screen.getByRole("link", { name: "Key Club" })).toHaveAttribute("href", "/s/nnhs/activities/key-club");
  });
  it("says what to do when it is empty", () => {
    show({ events: [], clubs: [] });
    expect(screen.getByText("Nothing here yet.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Explore activities" })).toHaveAttribute("href", "/s/nnhs/explore");
  });
});

describe("what is shown", () => {
  it("can be switched off, for a club and for school", async () => {
    // It shows right away, and the next click doesn't undo it, also while it is still being saved.
    let finish: (result: { ok: true }) => void = () => {};
    saveSettings.mockReturnValue(new Promise((resolve) => (finish = resolve)));
    const user = show();
    await user.click(screen.getByRole("checkbox", { name: "Kite Club" }));
    expect(saveSettings).toHaveBeenLastCalledWith("nnhs", { showSchool: true, hiddenClubs: ["a1"] });
    expect(day("Wednesday")).not.toHaveTextContent("Kite Club");
    await user.click(screen.getByRole("checkbox", { name: "School" }));
    expect(saveSettings).toHaveBeenLastCalledWith("nnhs", { showSchool: false, hiddenClubs: ["a1"] });
    expect(day("Wednesday")).not.toHaveTextContent("7:45 AM");
    await act(async () => finish({ ok: true }));
  });
  it("starts the way it was left", () => {
    show({}, { showSchool: false, hiddenClubs: ["a1"] });
    expect(screen.getByRole("checkbox", { name: "Kite Club" })).not.toBeChecked();
    expect(screen.getByRole("checkbox", { name: "School" })).not.toBeChecked();
    expect(day("Wednesday")).not.toHaveTextContent("Kite Club");
    expect(day("Wednesday")).not.toHaveTextContent("7:45 AM");
    expect(screen.queryByRole("region", { name: /overlap/ })).not.toBeInTheDocument();
  });
  it("goes back when it couldn't be saved", async () => {
    saveSettings.mockRejectedValue(new Error("offline"));
    const user = show();
    await user.click(screen.getByRole("checkbox", { name: "Kite Club" }));
    expect(await screen.findByText(/connection/i)).toBeInTheDocument();
    await waitFor(() => expect(screen.getByRole("checkbox", { name: "Kite Club" })).toBeChecked());
  });
});

describe("adding an event", () => {
  it("takes work on Monday, Wednesday and Friday from 5 to 7, and saves it by itself", async () => {
    save.mockResolvedValue({ ok: true, id: "new", days: { date: "2027-01-19", weekdays: [1, 3, 5], until: null } });
    const user = show({ events: [], clubs: [] });
    await user.click(screen.getByRole("button", { name: "Add event" }));
    const form = dialog("Add event");
    await user.type(form.getByLabelText("Title"), "Work");
    await user.click(form.getByRole("radio", { name: "Work" }));
    await user.selectOptions(within(form.getByRole("group", { name: "Starts at" })).getByLabelText("Hour"), "5");
    // An hour, until the student picks something else.
    const end = () => within(form.getByRole("group", { name: "Ends at" })).getByLabelText("Hour");
    expect(end()).toHaveValue("6");
    await user.selectOptions(end(), "7");
    await user.click(form.getByRole("radio", { name: "Yes, every week" }));
    // Today is a Tuesday, so that day is ticked already.
    for (const name of ["Tuesday", "Monday", "Wednesday", "Friday"]) await user.click(form.getByRole("checkbox", { name }));
    expect(form.getByText("Every Monday, Wednesday and Friday, starting Jan 20")).toBeInTheDocument();
    expect(await form.findByText("Saved", {}, PAUSE)).toBeInTheDocument();
    const [school, id, data] = save.mock.lastCall as [string, null, FormData];
    expect([school, id, answers(data)]).toEqual([
      "nnhs", null,
      { title: "Work", kind: "WORK", date: "2027-01-19", start_time: "17:00", end_time: "19:00", repeats: "yes", weekdays: [1, 3, 5], until: "", location: "" },
    ]);
    // Nothing is left to do, so Done only closes the window.
    const times = save.mock.calls.length;
    await user.click(form.getByRole("button", { name: "Done" }));
    await closed();
    expect(save).toHaveBeenCalledTimes(times);
    expect(window.location.search).toBe("");
  });
  it("changes the event it just made", async () => {
    save.mockResolvedValue(ONCE);
    const user = show();
    await user.click(screen.getByRole("button", { name: "Add event" }));
    const form = dialog("Add event");
    await user.type(form.getByLabelText("Title"), "Piano");
    expect(await form.findByText("Saved", {}, PAUSE)).toBeInTheDocument();
    await user.type(form.getByLabelText("Location (optional)"), "Room 5");
    await user.click(form.getByRole("button", { name: "Done" }));
    await closed();
    expect(save.mock.calls.map(([, id, data]) => [id, answers(data as FormData).title, answers(data as FormData).location])).toEqual([[null, "Piano", ""], ["new", "Piano", "Room 5"]]);
  });
  it("can be stopped: before it is saved, and after", async () => {
    save.mockResolvedValue(ONCE);
    const user = show();
    await user.click(screen.getByRole("button", { name: "Add event" }));
    await user.type(dialog("Add event").getByLabelText("Title"), "Piano");
    await user.click(dialog("Add event").getByRole("button", { name: "Cancel" }));
    await closed();
    expect(save).not.toHaveBeenCalled();
    expect(remove).not.toHaveBeenCalled();

    await user.click(screen.getByRole("button", { name: "Add event" }));
    await user.type(dialog("Add event").getByLabelText("Title"), "Piano");
    await user.click(await dialog("Add event").findByRole("button", { name: "Delete" }, PAUSE));
    await closed();
    expect(remove.mock.calls).toEqual([["nnhs", "new", null]]);
    expect(save).toHaveBeenCalledTimes(1);
  });
  it("also saves the last change when the window is closed right after it", async () => {
    save.mockResolvedValue(ONCE);
    const user = show();
    await user.click(screen.getByRole("button", { name: "Add event" }));
    await user.type(dialog("Add event").getByLabelText("Title"), "Piano");
    await user.click(dialog("Add event").getByRole("button", { name: "Close" }));
    await closed();
    await waitFor(() => expect(save).toHaveBeenCalledOnce());
    expect(answers(save.mock.lastCall![2] as FormData).title).toBe("Piano");
  });
  it("says on the calendar when that didn't work", async () => {
    save.mockRejectedValue(new Error("offline"));
    const user = show();
    await user.click(screen.getByRole("button", { name: "Add event" }));
    await user.type(dialog("Add event").getByLabelText("Title"), "Piano");
    await user.click(dialog("Add event").getByRole("button", { name: "Close" }));
    await closed();
    expect(await screen.findByRole("alert")).toHaveTextContent("Your last change wasn’t saved. We couldn't reach the server.");
  });
  it("starts with the day and time of an empty spot, and moves the end with the start", async () => {
    const user = show();
    const column = day("Thursday").querySelector(".hour-lines")!;
    vi.spyOn(column, "getBoundingClientRect").mockReturnValue({ top: 100, height: 1600 } as DOMRect);
    fireEvent.click(column, { clientY: 100 + 1460 }); // 6 AM to 10 PM, 100 pixels an hour: 8:36 PM
    const form = dialog("Add event");
    expect(form.getByLabelText("Day")).toHaveValue("2027-01-21");
    const time = (name: string) => screen.getByRole("dialog").querySelector<HTMLInputElement>(`input[name="${name}"]`)!.value;
    expect([time("start_time"), time("end_time")]).toEqual(["20:30", "21:30"]);
    await user.selectOptions(within(form.getByRole("group", { name: "Starts at" })).getByLabelText("Hour"), "11");
    expect([time("start_time"), time("end_time")]).toEqual(["23:30", "00:00"]); // not past midnight
  });
  it("ticks the weekday of the day, and moves it along", async () => {
    const user = show();
    await user.click(screen.getByRole("button", { name: "Add event" }));
    const form = dialog("Add event");
    await user.click(form.getByRole("radio", { name: "Yes, every week" }));
    expect(form.getByRole("checkbox", { name: "Tuesday" })).toBeChecked();
    fireEvent.change(form.getByLabelText("Day"), { target: { value: "2027-01-22" } });
    expect(form.getAllByRole("checkbox", { checked: true }).map((c) => c.getAttribute("aria-label"))).toEqual(["Friday"]);
  });
  it("says what is missing, and marks it after Done", async () => {
    save.mockResolvedValue({ ok: false, errors: { start_time: "Choose when it starts.", end_time: "Choose when it ends." } });
    const user = show();
    await user.click(screen.getByRole("button", { name: "Add event" }));
    const form = dialog("Add event");
    expect(form.getByRole("radio", { name: "Other" })).toBeChecked();
    await user.type(form.getByLabelText("Title"), "Piano");
    expect(await form.findByText("Not saved yet: Choose when it starts.", {}, PAUSE)).toBeInTheDocument();
    const start = form.getByRole("group", { name: "Starts at" });
    expect(start).not.toHaveAccessibleDescription();
    await user.click(form.getByRole("button", { name: "Done" }));
    await waitFor(() => expect(start).toHaveAccessibleDescription("Choose when it starts."));
    expect(form.getByLabelText("Title")).toHaveValue("Piano");
    expect(within(start).getByLabelText("Hour")).toHaveFocus();
  });
  it("goes to the week of the new event", async () => {
    save.mockResolvedValue({ ok: true, id: "new", days: { date: "2027-02-02", weekdays: [1], until: null } });
    const user = show();
    await user.click(screen.getByRole("button", { name: "Add event" }));
    await user.click(screen.getByRole("button", { name: "Done" }));
    await closed();
    // The first Monday after February 2.
    expect(window.location.search).toBe("?week=2027-02-07");
  });
});

describe("an event", () => {
  it("shows its details", async () => {
    const user = show();
    await user.click(eventOn("Wednesday", /^Work/));
    const window = screen.getByRole("dialog", { name: "Work" });
    for (const fact of ["Wednesday, Jan 20 · 5:00–7:00 PM", "Every Monday, Wednesday and Friday", "Corner Café", "Overlaps with Kite Club, 5:00–5:30 PM"]) expect(window).toHaveTextContent(fact);
  });
  it("of a club leads to its page, and only the teachers change it", async () => {
    const user = show();
    await user.click(eventOn("Wednesday", /^Kite Club/));
    const club = dialog("Kite Club");
    expect(club.getByRole("link", { name: "Open the club’s page" })).toHaveAttribute("href", "/s/nnhs/activities/kite-club");
    expect(club.getByText("From your Saved Activities")).toBeInTheDocument();
    expect(club.queryByRole("link", { name: "Change" })).not.toBeInTheDocument();
    expect(club.queryByRole("button", { name: "Change" })).not.toBeInTheDocument();
    expect(club.queryByRole("button", { name: "Delete" })).not.toBeInTheDocument();
  });
  it("of a club leads its teacher to the form", async () => {
    const mine = toCalendarClub({ ...sparseClub(), profile: { ...sparseClub().profile, status: "DRAFT" }, meetings: [meeting({ weekdays: [3], start_time: "16:30:00", end_time: "17:30:00" })] }, TIME_ZONE, true);
    const user = show({ events: [], clubs: [mine] }, undefined, false);
    expect(screen.getByText("Clubs you run or saved")).toBeInTheDocument();
    await user.click(eventOn("Wednesday", /^Kite Club/));
    const club = dialog("Kite Club");
    expect(club.getByText("You run this club")).toBeInTheDocument();
    // Students can't see it yet, but its teacher has the preview.
    expect(club.getByRole("link", { name: "Open the club’s page" })).toHaveAttribute("href", "/s/nnhs/staff/activities/a1/preview");
    expect(club.getByRole("link", { name: "Change" })).toHaveAttribute("href", "/s/nnhs/staff/activities/a1/edit?step=3");
  });
  it("that repeats can be changed on one day only", async () => {
    changeDay.mockResolvedValue(ONCE);
    const user = show();
    await user.click(eventOn("Wednesday", /^Work/));
    await user.click(screen.getByRole("button", { name: "Change" }));
    await user.click(dialog("Change “Work”").getByRole("button", { name: "Only Wednesday, Jan 20" }));
    const form = dialog("Change only Wednesday, Jan 20");
    expect(form.getByLabelText("Title")).toHaveFocus();
    expect(form.queryByText("Does it repeat?")).not.toBeInTheDocument();
    await user.selectOptions(within(form.getByRole("group", { name: "Ends at" })).getByLabelText("Hour"), "8");
    expect(await form.findByText("Saved", {}, PAUSE)).toBeInTheDocument();
    const [school, id, onDay, data] = changeDay.mock.calls[0] as [string, string, string, FormData];
    expect([school, id, onDay, answers(data)]).toEqual([
      "nnhs", "e1", "2027-01-20", { title: "Work", kind: "WORK", date: "2027-01-20", start_time: "17:00", end_time: "20:00", weekdays: [], location: "Corner Café" },
    ]);
    expect(save).not.toHaveBeenCalled();
    // The day is an event of its own now, so the next change goes to that one.
    save.mockResolvedValue(ONCE);
    await user.type(form.getByLabelText("Title"), " late");
    await user.click(form.getByRole("button", { name: "Done" }));
    await closed();
    expect(changeDay).toHaveBeenCalledOnce();
    expect(save.mock.calls.map(([, to, sent]) => [to, answers(sent as FormData).title])).toEqual([["new", "Work late"]]);
  });
  it("that was only looked at stays as it is", async () => {
    const user = show();
    for (const which of ["Only Wednesday, Jan 20", /^All days/]) {
      await user.click(eventOn("Wednesday", /^Work/));
      await user.click(screen.getByRole("button", { name: "Change" }));
      await user.click(dialog("Change “Work”").getByRole("button", { name: which }));
      await user.click(screen.getByRole("button", { name: "Done" }));
      await closed();
    }
    expect(changeDay).not.toHaveBeenCalled();
    expect(save).not.toHaveBeenCalled();
  });
  it("that repeats can be changed on all days", async () => {
    save.mockResolvedValue({ ok: true, id: "e1", days: { date: "2027-01-04", weekdays: [1, 3], until: null } });
    const user = show();
    await user.click(eventOn("Wednesday", /^Work/));
    await user.click(screen.getByRole("button", { name: "Change" }));
    await user.click(dialog("Change “Work”").getByRole("button", { name: /^All days/ }));
    const form = dialog("Change event");
    expect(form.getByLabelText("Day")).toHaveValue("2027-01-04");
    await user.click(form.getByRole("checkbox", { name: "Friday" }));
    await user.click(form.getByRole("button", { name: "Done" }));
    await closed();
    const [school, id, data] = save.mock.calls[0] as [string, string, FormData];
    expect([school, id, answers(data)]).toMatchObject(["nnhs", "e1", { repeats: "yes", weekdays: [1, 3], date: "2027-01-04" }]);
  });
  it("that repeats can be deleted on one day or on all of them", async () => {
    const user = show();
    for (const [choice, sent] of [["Only Wednesday, Jan 20", "2027-01-20"], [/^All days/, null]] as const) {
      await user.click(eventOn("Wednesday", /^Work/));
      await user.click(screen.getByRole("button", { name: "Delete" }));
      await user.click(dialog("Delete “Work”?").getByRole("button", { name: choice }));
      await closed();
      expect(remove).toHaveBeenLastCalledWith("nnhs", "e1", sent);
    }
  });
  it("that happens once asks before it is deleted, and says when that didn't work", async () => {
    remove.mockResolvedValue({ ok: false, message: "Something went wrong. Please try again." });
    const user = show();
    await user.click(eventOn("Saturday", /^Dentist/));
    await user.click(screen.getByRole("button", { name: "Delete" }));
    expect(remove).not.toHaveBeenCalled();
    const ask = dialog("Delete “Dentist”?");
    await user.click(ask.getByRole("button", { name: "Delete" }));
    expect(await ask.findByText("Something went wrong. Please try again.")).toBeInTheDocument();
    expect(remove).toHaveBeenLastCalledWith("nnhs", "e2", null);
  });
  it("stays open after a double click, and isn't deleted by one", async () => {
    const user = show();
    await user.click(eventOn("Wednesday", /^Work/));
    const window = screen.getByRole("dialog");
    // The second click lands on whatever is there now: next to the window, or on a button of its next page.
    const secondClick = (target: Element) => {
      fireEvent.mouseDown(target, { detail: 2 });
      fireEvent.click(target, { detail: 2 });
    };
    secondClick(window);
    expect(window).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Delete" }));
    secondClick(screen.getByRole("button", { name: /^All days/ }));
    expect(remove).not.toHaveBeenCalled();
    // One click next to the window closes it.
    fireEvent.mouseDown(window, { detail: 1 });
    fireEvent.click(window, { detail: 1 });
    await closed();
  });
});
