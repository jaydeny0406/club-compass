import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { DayOff, SchoolHours } from "@/lib/calendar/items";

const saveHours = vi.fn();
const saveDayOff = vi.fn();
const deleteDayOff = vi.fn();
vi.mock("@/features/school-hours/actions", () => ({
  saveSchoolHoursAction: (...args: unknown[]) => saveHours(...args),
  saveDayOffAction: (...args: unknown[]) => saveDayOff(...args),
  deleteDayOffAction: (...args: unknown[]) => deleteDayOff(...args),
}));

import { SchoolHoursEditor } from "@/features/school-hours/school-hours-editor";

beforeEach(() => {
  for (const action of [saveHours, saveDayOff, deleteDayOff]) action.mockReset().mockResolvedValue({ ok: true });
});

/** No school on Fridays, and a late start on Wednesdays. */
const HOURS: SchoolHours[] = [1, 2, 3, 4].map((weekday) => ({ weekday, start: weekday === 3 ? "08:45" : "07:45", end: "15:10" }));
const BREAK: DayOff = { id: "d1", name: "Winter break", from: "2026-12-21", to: "2027-01-04" };

function show(hours: SchoolHours[] = HOURS, daysOff: DayOff[] = [BREAK]) {
  render(<SchoolHoursEditor schoolSlug="nnhs" hours={hours} daysOff={daysOff} />);
  return userEvent.setup();
}
const dialog = (name: string) => within(screen.getByRole("dialog", { name }));
const row = (name: string) => screen.getByText(name, { selector: "li > span" }).closest("li")!;
const closed = () => waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
const answers = (data: FormData) => ({ ...Object.fromEntries(data), ...(data.has("weekdays") ? { weekdays: data.getAll("weekdays").map(Number) } : {}) });

describe("the school day", () => {
  it("starts with one form for all five days", async () => {
    const user = show([], []);
    expect(screen.getByText("No hours yet, so calendars don’t show school.")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Enter the school’s hours" }));
    const form = dialog("School hours");
    expect(form.getAllByRole("checkbox", { checked: true })).toHaveLength(5);
    await user.selectOptions(within(form.getByRole("group", { name: "School starts at" })).getByLabelText("Hour"), "8");
    await user.selectOptions(within(form.getByRole("group", { name: "School ends at" })).getByLabelText("Hour"), "3");
    await user.click(form.getByRole("button", { name: "Save" }));
    await closed();
    const [school, data] = saveHours.mock.calls[0] as [string, FormData];
    // Mornings are AM and afternoons PM without choosing it.
    expect([school, answers(data)]).toEqual(["nnhs", { weekdays: [1, 2, 3, 4, 5], open: "yes", start_time: "08:00", end_time: "15:00" }]);
  });
  it("can be different on some days, or not be there at all", async () => {
    const user = show();
    expect(row("Monday")).toHaveTextContent("7:45 AM–3:10 PM");
    expect(row("Wednesday")).toHaveTextContent("8:45 AM–3:10 PM");
    expect(row("Friday")).toHaveTextContent("No school");

    await user.click(screen.getByRole("button", { name: "Change Wednesday" }));
    const form = dialog("School hours");
    expect(form.getAllByRole("checkbox", { checked: true }).map((c) => c.getAttribute("aria-label"))).toEqual(["Wednesday"]);
    expect(within(form.getByRole("group", { name: "School starts at" })).getByLabelText("Hour")).toHaveValue("8");
    await user.click(form.getByRole("radio", { name: "No" }));
    expect(form.queryByRole("group", { name: "School starts at" })).not.toBeInTheDocument();
    await user.click(form.getByRole("button", { name: "Save" }));
    await closed();
    expect(answers(saveHours.mock.calls[0]![1] as FormData)).toEqual({ weekdays: [3], open: "no" });

    // A day without school so far starts with "No", and with the hours of another day.
    await user.click(screen.getByRole("button", { name: "Change Friday" }));
    expect(dialog("School hours").getByRole("radio", { name: "No" })).toBeChecked();
    await user.click(dialog("School hours").getByRole("radio", { name: "Yes" }));
    expect(within(dialog("School hours").getByRole("group", { name: "School starts at" })).getByLabelText("Minute")).toHaveValue("45");
  });
});

describe("days off", () => {
  it("can be added, and say what is missing", async () => {
    saveDayOff.mockResolvedValueOnce({ ok: false, errors: { name: "Enter a name, such as Winter break." } });
    const user = show();
    await user.click(screen.getByRole("button", { name: "Add a day off" }));
    const form = dialog("Add a day off");
    await user.type(form.getByLabelText("First day"), "2027-01-18");
    await user.click(form.getByRole("button", { name: "Save" }));
    expect(await form.findByText("Enter a name, such as Winter break.")).toBeInTheDocument();
    expect(form.getByLabelText("Name")).toHaveFocus();
    expect(form.getByLabelText("First day")).toHaveValue("2027-01-18");
    await user.type(form.getByLabelText("Name"), "MLK Day{Enter}");
    await closed();
    const [school, id, data] = saveDayOff.mock.calls[1] as [string, null, FormData];
    expect([school, id, answers(data)]).toEqual(["nnhs", null, { name: "MLK Day", first_date: "2027-01-18", last_date: "" }]);
  });
  it("can be changed, and deleted after a question", async () => {
    const user = show();
    expect(row("Winter break")).toHaveTextContent("Dec 21, 2026 – Jan 4, 2027");
    await user.click(screen.getByRole("button", { name: "Change Winter break" }));
    const form = dialog("Change day off");
    expect(form.getByLabelText("Last day (optional)")).toHaveValue("2027-01-04");
    const ask = vi.spyOn(window, "confirm").mockReturnValueOnce(false).mockReturnValueOnce(true);
    await user.click(form.getByRole("button", { name: "Delete" }));
    expect(deleteDayOff).not.toHaveBeenCalled();
    await user.click(form.getByRole("button", { name: "Delete" }));
    await closed();
    expect(ask.mock.calls[0]![0]).toBe("Delete “Winter break”? School and club meetings show up again on these days.");
    expect(deleteDayOff).toHaveBeenCalledExactlyOnceWith("nnhs", "d1");
  });
});
