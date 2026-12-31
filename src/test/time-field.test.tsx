import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { TimeField } from "@/components/forms/time-field";
import { HOUR_CHOICES, MINUTE_CHOICES, isOnTimeStep, joinTime, splitTime } from "@/lib/dates/time-step";

describe("5-minute times", () => {
  it("offers 12 hours and 12 minute steps", () => {
    expect(HOUR_CHOICES).toEqual(["12", "1", "2", "3", "4", "5", "6", "7", "8", "9", "10", "11"]);
    expect(MINUTE_CHOICES).toEqual(["00", "05", "10", "15", "20", "25", "30", "35", "40", "45", "50", "55"]);
    expect([isOnTimeStep("15:35"), isOnTimeStep("15:35:00"), isOnTimeStep("15:32")]).toEqual([true, true, false]);
  });
  it("converts every time of day to AM/PM parts and back", () => {
    expect(splitTime("00:05")).toEqual({ hour: "12", minute: "05", period: "AM" });
    expect(splitTime("12:00")).toEqual({ hour: "12", minute: "00", period: "PM" });
    for (let h = 0; h < 24; h++) for (const m of MINUTE_CHOICES) {
      const time = `${String(h).padStart(2, "0")}:${m}`;
      expect(joinTime(splitTime(time))).toBe(time);
    }
  });
});

describe("TimeField", () => {
  const submitted = (container: HTMLElement) => container.querySelector<HTMLInputElement>('input[name="t"]')!.value;

  it("builds a time from clicks: hour, minute, then AM or PM", async () => {
    const user = userEvent.setup();
    const { container } = render(<TimeField idPrefix="x" name="t" label="Start time" />);
    const group = within(screen.getByRole("group", { name: "Start time" }));
    expect(submitted(container)).toBe("");
    await user.selectOptions(group.getByLabelText("Hour"), "7");
    expect(submitted(container)).toBe("19:00"); // on the hour, PM by default
    await user.selectOptions(group.getByLabelText("Minute"), "35");
    await user.selectOptions(group.getByLabelText("AM or PM"), "AM");
    expect(submitted(container)).toBe("07:35");
  });
  it("shows a saved time, and lets an optional one be cleared", async () => {
    const user = userEvent.setup();
    const onClear = vi.fn();
    const { container } = render(<TimeField idPrefix="x" name="t" label="End time" defaultValue="16:05" onClear={onClear} />);
    expect(screen.getByLabelText("Hour")).toHaveValue("4");
    expect(screen.getByLabelText("Minute")).toHaveValue("05");
    await user.click(screen.getByRole("button", { name: "Clear End time" }));
    expect(submitted(container)).toBe("");
    expect(onClear).toHaveBeenCalledOnce();
  });
  it("says every new time, and can start on AM or without a way to clear it", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<TimeField idPrefix="x" name="t" label="School starts at" emptyPeriod="AM" clearable={false} onChange={onChange} />);
    await user.selectOptions(screen.getByLabelText("Hour"), "7");
    await user.selectOptions(screen.getByLabelText("Minute"), "45");
    expect(onChange.mock.calls).toEqual([["07:00"], ["07:45"]]);
    expect(screen.queryByRole("button", { name: /Clear/ })).not.toBeInTheDocument();
  });
});
