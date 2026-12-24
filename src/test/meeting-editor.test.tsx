import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

const saveMock = vi.fn();
vi.mock("@/features/scheduling/actions", () => ({
  saveMeetingAction: (...args: unknown[]) => saveMock(...args),
  deleteMeetingAction: vi.fn(),
}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }) }));

import { MeetingEditor } from "@/features/scheduling/meeting-editor";

beforeEach(() => {
  saveMock.mockReset();
  saveMock.mockResolvedValue({ ok: true, id: "m1", message: "Saved" });
});

/** The questions with a "★ Required" tag. ("Required" is also one of the attendance choices.) */
const mustAnswer = () => screen.queryAllByText("★").map((star) => star.parentElement?.parentElement?.textContent?.split("★")[0]);

describe("the meeting form", () => {
  it("lets a note explain a monthly meeting instead of a day and time", async () => {
    const user = userEvent.setup();
    render(<MeetingEditor schoolSlug="nnhs" activityId="a1" meetings={[]} yearStart="2026-08-12" yearEnd="2027-05-28" />);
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
});
