import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { toCsv } from "@/lib/csv";
import { interestSchema } from "@/lib/validation/interest";
import { issuesToErrors } from "@/lib/validation/schedule";

const send = vi.fn();
const withdraw = vi.fn();
const markAdded = vi.fn();
vi.mock("@/features/interest/actions", () => ({
  sendInterestAction: (...args: unknown[]) => send(...args),
  withdrawInterestAction: (...args: unknown[]) => withdraw(...args),
  markAddedAction: (...args: unknown[]) => markAdded(...args),
}));

import { InterestPanel } from "@/features/interest/interest-panel";
import { InterestedList, type ListedStudent } from "@/features/interest/interested-list";

beforeAll(() => {
  // The test browser (jsdom) has no pop-up windows of its own.
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function () {
    this.open = false;
    this.dispatchEvent(new Event("close"));
  };
});
beforeEach(() => {
  for (const action of [send, withdraw, markAdded]) action.mockReset().mockResolvedValue({ ok: true });
});

const answers = (over: Record<string, unknown> = {}) => interestSchema.safeParse({ name: "Maya Chen", grade: "10", is_new: "yes", student_number: "123456", ...over });

describe("the answers", () => {
  it("are tidied up", () => {
    expect(answers({ name: "  Maya \n Chen ", student_number: " 123 456 " }).data).toEqual({ name: "Maya Chen", grade: 10, is_new: true, student_number: "123456" });
    expect(answers({ is_new: "no" }).data?.is_new).toBe(false);
  });
  it("are all required", () => {
    const result = interestSchema.safeParse({});
    expect(issuesToErrors(result.error!.issues)).toEqual({ name: "Enter your name.", grade: "Choose your grade.", is_new: "Choose one.", student_number: "Enter your student ID number." });
  });
  it("have to make sense", () => {
    expect(answers({ grade: "8" }).success).toBe(false);
    expect(answers({ is_new: "maybe" }).success).toBe(false);
    expect(answers({ student_number: "12" }).success).toBe(false);
    expect(answers({ student_number: "=1+1" }).success).toBe(false);
    expect(answers({ name: "x".repeat(101) }).success).toBe(false);
  });
});

const START = { email: "maya@stu.school.test", name: "Maya Chen", grade: null, studentNumber: "", sent: null, sentOn: null };
const SENT = { activityId: "a1", name: "Maya Chen", grade: 10, isNew: true, studentNumber: "123456", sentAt: "2026-12-26T12:00:00Z" };
const panel = (student: React.ComponentProps<typeof InterestPanel>["student"]) => <InterestPanel schoolSlug="nnhs" activityId="a1" activityName="Kite Club" student={student} />;

describe("I'm interested", () => {
  it("asks for the details in a form, with the school email already decided", async () => {
    const user = userEvent.setup();
    render(panel(START));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "I’m interested" }));

    const form = screen.getByRole("dialog", { name: "I’m interested in Kite Club" });
    expect(within(form).getByLabelText("Your name")).toHaveValue("Maya Chen");
    expect(form).toHaveTextContent("maya@stu.school.test");
    expect(within(form).getAllByRole("textbox")).toHaveLength(2);

    await user.click(within(form).getByLabelText("11"));
    await user.click(within(form).getByLabelText("No, I’m returning"));
    await user.type(within(form).getByLabelText("Student ID number"), "123456{Enter}");
    await waitFor(() => expect(send).toHaveBeenCalledTimes(1));
    const [school, activity, data] = send.mock.calls[0] as [string, string, FormData];
    expect([school, activity, Object.fromEntries(data)]).toEqual(["nnhs", "a1", { name: "Maya Chen", grade: "11", is_new: "no", student_number: "123456" }]);
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  });

  it("shows what is missing and keeps what was typed", async () => {
    const user = userEvent.setup();
    send.mockResolvedValue({ ok: false, errors: { grade: "Choose your grade.", student_number: "Check your student ID number." } });
    render(panel(START));
    await user.click(screen.getByRole("button", { name: "I’m interested" }));
    await user.type(screen.getByLabelText("Student ID number"), "1!");
    await user.click(screen.getByRole("button", { name: "Send" }));
    expect(await screen.findByText("Choose your grade.")).toBeInTheDocument();
    expect(screen.getByLabelText("Student ID number")).toHaveValue("1!");
    expect(screen.getByLabelText("Student ID number")).toHaveAccessibleDescription("Check your student ID number.");
    expect(screen.getByLabelText("9")).toHaveFocus();
  });

  it("says so when the internet connection fails", async () => {
    const user = userEvent.setup();
    send.mockRejectedValue(new Error("offline"));
    render(panel(START));
    await user.click(screen.getByRole("button", { name: "I’m interested" }));
    await user.click(screen.getByRole("button", { name: "Send" }));
    expect(await within(screen.getByRole("dialog")).findByRole("alert")).toBeInTheDocument();
  });

  it("lets a student change their details or take them back", async () => {
    const user = userEvent.setup();
    render(panel({ ...START, grade: 10, studentNumber: "123456", sent: SENT, sentOn: "Dec 26, 2026" }));
    expect(screen.queryByRole("button", { name: "I’m interested" })).not.toBeInTheDocument();
    expect(screen.getByText(/went to the club’s teachers on Dec 26, 2026/)).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Change my details" }));
    expect(screen.getByLabelText("10")).toBeChecked();
    expect(screen.getByLabelText("Yes, I’m new")).toBeChecked();
    // Cancel throws changes away.
    await user.type(screen.getByLabelText("Student ID number"), "9");
    await user.click(screen.getByRole("button", { name: "Cancel" }));
    await user.click(screen.getByRole("button", { name: "Change my details" }));
    expect(screen.getByLabelText("Student ID number")).toHaveValue("123456");
    await user.click(screen.getByRole("button", { name: "Cancel" }));

    const confirm = vi.spyOn(window, "confirm").mockReturnValueOnce(false).mockReturnValueOnce(true);
    await user.click(screen.getByRole("button", { name: "No longer interested" }));
    expect(withdraw).not.toHaveBeenCalled();
    await user.click(screen.getByRole("button", { name: "No longer interested" }));
    await waitFor(() => expect(withdraw).toHaveBeenCalledWith("nnhs", "a1"));
    confirm.mockRestore();
  });

  it("shows teachers the form, but they can't send it", async () => {
    const user = userEvent.setup();
    render(panel(null));
    await user.click(screen.getByRole("button", { name: "I’m interested" }));
    expect(screen.getByRole("dialog")).toHaveTextContent("Only students can send it.");
    await user.type(screen.getByLabelText("Your name"), "Ms. Patel{Enter}");
    await user.click(screen.getByRole("button", { name: "Send" }));
    expect(send).not.toHaveBeenCalled();
  });
});

const listed = (over: Partial<ListedStudent>): ListedStudent => ({
  id: "i1", name: "Maya Chen", email: "maya@stu.school.test", grade: 10, isNew: true, studentNumber: "123456",
  interestedAt: "2026-12-26T12:00:00Z", interestedOn: "Dec 26, 2026", addedAt: null, added: false, withdrawnAt: null, ...over,
});
const NEWEST = listed({});
const NEW = listed({ id: "i2", name: "Leo Park", email: "leo@stu.school.test", isNew: false, interestedAt: "2026-12-20T12:00:00Z" });
const OLD = listed({ id: "i3", name: "Ana Ruiz", email: "ana@stu.school.test", interestedAt: "2026-12-01T12:00:00Z", added: true });
const list = (students: ListedStudent[]) => <InterestedList schoolSlug="nnhs" activityId="a1" fileName="kites.csv" students={students} />;

describe("the teacher's list", () => {
  it("copies the emails that still have to be added, then marks them", async () => {
    const user = userEvent.setup();
    const { rerender } = render(list([NEWEST, NEW, OLD]));
    expect(screen.getByRole("heading", { name: "2 students to add to your email list" })).toBeInTheDocument();
    expect(screen.getAllByRole("row")).toHaveLength(4);

    await user.click(screen.getByRole("button", { name: "Copy 2 emails" }));
    expect(await screen.findByText(/^Copied 2 emails\./)).toBeInTheDocument();
    expect(await navigator.clipboard.readText()).toBe("maya@stu.school.test, leo@stu.school.test");
    await user.click(screen.getByRole("button", { name: "Copy all emails" }));
    expect(await screen.findByText(/^Copied 3 emails\./)).toBeInTheDocument();

    // Only up to the last sign-up on this screen, not whoever came after it was opened.
    await user.click(screen.getByRole("button", { name: "Mark as added" }));
    await waitFor(() => expect(markAdded).toHaveBeenCalledWith("nnhs", "a1", NEWEST.interestedAt));
    rerender(list([NEWEST, NEW, OLD].map((s) => ({ ...s, added: true }))));
    expect(screen.queryByText(/to add to your email list/)).not.toBeInTheDocument();
    expect(screen.getAllByText("Added")).toHaveLength(3);
  });

  it("makes a spreadsheet that opens safely in Excel", () => {
    const text = toCsv([["Name", "Student ID"], ['Ana "Annie" Ruiz, Jr.', "0123"], ["=HYPERLINK(1)", "-5"]]);
    expect(text).toBe('\uFEFFName,Student ID\r\n"Ana ""Annie"" Ruiz, Jr.",0123\r\n\'=HYPERLINK(1),\'-5');
  });
});
