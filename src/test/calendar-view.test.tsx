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

function show(over: Partial<CalendarData> = {}, settings: { showSchool: boolean; hiddenClubs: string[] } = { showSchool: true, hiddenClubs: [] }) {
  const data = { year: YEAR, events: [WORK, DENTIST], clubs: [KITES], schoolHours: SCHOOL, daysOff: [], ...over };
  render(<CalendarView schoolSlug="nnhs" timeZone={TIME_ZONE} today="2027-01-19" data={data} settings={settings} />);
  return userEvent.setup();
}
// Every day is there twice: in the grid for wide screens, and in the list for phones.
const day = (name: string, place: "grid" | "list" = "grid") => screen.getAllByRole("region", { name: new RegExp(`^${name}`) })[place === "grid" ? 0 : 1]!;
const eventOn = (name: string, title: RegExp) => within(day(name)).getByRole("button", { name: title });
const dialog = (name: string | RegExp) => within(screen.getByRole("dialog", { name }));
const closed = () => waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
const answers = (data: FormData) => ({ ...Object.fromEntries(data), weekdays: data.getAll("weekdays").map(Number).sort() });
const ONCE = { ok: true, days: { date: "2027-01-20", weekdays: [], until: null } };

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
    const keys = { ...KITES, id: "a2", slug: "key-club", name: "Key Club", meetings: [varies] };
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
  it("takes work on Monday, Wednesday and Friday from 5 to 7", async () => {
    save.mockResolvedValue({ ok: true, days: { date: "2027-01-19", weekdays: [1, 3, 5], until: null } });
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
    await user.click(form.getByRole("button", { name: "Save" }));
    await closed();
    const [school, id, data] = save.mock.calls[0] as [string, null, FormData];
    expect([school, id, answers(data)]).toEqual([
      "nnhs", null,
      { title: "Work", kind: "WORK", date: "2027-01-19", start_time: "17:00", end_time: "19:00", repeats: "yes", weekdays: [1, 3, 5], until: "", location: "" },
    ]);
    expect(window.location.search).toBe("");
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
  it("shows what is missing, and keeps the rest", async () => {
    save.mockResolvedValue({ ok: false, errors: { kind: "Choose what kind it is.", start_time: "Choose when it starts." } });
    const user = show();
    await user.click(screen.getByRole("button", { name: "Add event" }));
    const form = dialog("Add event");
    await user.type(form.getByLabelText("Title"), "Piano");
    await user.click(form.getByRole("button", { name: "Save" }));
    expect(await form.findByText("Choose what kind it is.")).toBeInTheDocument();
    expect(form.getByRole("group", { name: "What kind?" })).toHaveAccessibleDescription("Choose what kind it is.");
    expect(form.getByLabelText("Title")).toHaveValue("Piano");
    expect(form.getByRole("radio", { name: "Club" })).toHaveFocus();
  });
  it("goes to the week of the new event", async () => {
    save.mockResolvedValue({ ok: true, days: { date: "2027-02-02", weekdays: [1], until: null } });
    const user = show();
    await user.click(screen.getByRole("button", { name: "Add event" }));
    await user.click(screen.getByRole("button", { name: "Save" }));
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
    expect(club.queryByRole("button", { name: "Change" })).not.toBeInTheDocument();
    expect(club.queryByRole("button", { name: "Delete" })).not.toBeInTheDocument();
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
    await user.click(form.getByRole("button", { name: "Save" }));
    await closed();
    const [school, id, onDay, data] = changeDay.mock.calls[0] as [string, string, string, FormData];
    expect([school, id, onDay, answers(data)]).toEqual([
      "nnhs", "e1", "2027-01-20", { title: "Work", kind: "WORK", date: "2027-01-20", start_time: "17:00", end_time: "20:00", weekdays: [], location: "Corner Café" },
    ]);
    expect(save).not.toHaveBeenCalled();
  });
  it("that repeats can be changed on all days", async () => {
    save.mockResolvedValue({ ok: true, days: { date: "2027-01-04", weekdays: [1, 3], until: null } });
    const user = show();
    await user.click(eventOn("Wednesday", /^Work/));
    await user.click(screen.getByRole("button", { name: "Change" }));
    await user.click(dialog("Change “Work”").getByRole("button", { name: /^All days/ }));
    const form = dialog("Change event");
    expect(form.getByLabelText("Day")).toHaveValue("2027-01-04");
    await user.click(form.getByRole("checkbox", { name: "Friday" }));
    await user.click(form.getByRole("button", { name: "Save" }));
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
