import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

const actions = vi.hoisted(() => ({ createInvitationAction: vi.fn(), markInvitedAction: vi.fn(), setAccessAction: vi.fn(), changeRoleAction: vi.fn(), fixEmailAction: vi.fn(), removeWaitingAction: vi.fn() }));
vi.mock("@/features/admin/people-actions", () => actions);
const school = vi.hoisted(() => ({ saveSettingsAction: vi.fn(), changeSchoolYearAction: vi.fn(), startSchoolYearAction: vi.fn() }));
vi.mock("@/features/admin/school-actions", () => school);

import { InviteButton, RemindButton, type Sender } from "@/features/admin/message-buttons";
import { MessageDialog } from "@/features/admin/message-dialog";
import { StaffList, WaitingList } from "@/features/admin/people-lists";
import { SettingsForm } from "@/features/admin/school-year-editor";

const sender: Sender = { schoolSlug: "north", school: "North High", timeZone: "America/Chicago", name: "Ada Admin" };
const letter = { subject: "Your club page", body: "Hello,\n\nPlease look." };

/** A clipboard that remembers what was copied, or refuses. */
function clipboard(refuses = false) {
  const copied: string[] = [];
  const writeText = (text: string) => (refuses ? Promise.reject(new Error("no")) : Promise.resolve(void copied.push(text)));
  Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText } });
  return copied;
}

beforeEach(() => {
  for (const action of Object.values(actions)) action.mockReset().mockResolvedValue({ ok: true, message: "Done." });
});
afterEach(() => vi.restoreAllMocks());

describe("the window with a finished email", () => {
  it("opens it in the administrator's own mailbox, and remembers that", async () => {
    const user = userEvent.setup();
    const copied = clipboard();
    const onUse = vi.fn();
    render(<MessageDialog draft={{ title: "Invitation", recipients: { to: ["t@school.test"] }, message: letter }} onUse={onUse} onClose={() => {}} />);
    const window = screen.getByRole("dialog", { name: "Invitation" });
    // It starts at the top, not at the first button further down.
    expect(within(window).getByRole("heading", { name: "Invitation" })).toHaveFocus();
    expect(window).toHaveTextContent("Tot@school.testSubjectYour club page");
    expect(within(window).getByRole("link", { name: /^Open in Gmail/ })).toHaveAttribute("href", expect.stringContaining("https://mail.google.com/mail/?view=cm"));
    expect(within(window).getByRole("link", { name: "Open in my email app" })).toHaveAttribute("href", expect.stringContaining("mailto:t@school.test?"));
    expect(within(window).queryByRole("button", { name: "Copy addresses" })).not.toBeInTheDocument();
    expect(onUse).not.toHaveBeenCalled();

    await user.click(within(window).getByRole("button", { name: "Copy message" }));
    expect(await within(window).findByText("Copied the message.")).toBeInTheDocument();
    expect(copied).toEqual([letter.body]);
    expect(onUse).toHaveBeenCalledTimes(1);
  });

  it("says so when the browser doesn't allow copying", async () => {
    const user = userEvent.setup();
    clipboard(true);
    const onUse = vi.fn();
    render(<MessageDialog draft={{ title: "Invitation", recipients: { to: ["t@school.test"] }, message: letter }} onUse={onUse} onClose={() => {}} />);
    await user.click(screen.getByRole("button", { name: "Copy message" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("didn’t allow copying");
    expect(onUse).not.toHaveBeenCalled();
  });

  it("explains what to do when there are too many addresses for one click", async () => {
    const user = userEvent.setup();
    const copied = clipboard();
    const bcc = Array.from({ length: 400 }, (_, i) => `teacher.number.${i}@school.test`);
    render(<MessageDialog draft={{ title: "Everyone", recipients: { to: [], bcc }, message: letter }} onClose={() => {}} />);
    expect(screen.queryByRole("link")).not.toBeInTheDocument();
    expect(screen.getByRole("dialog")).toHaveTextContent("Start a new email yourself");
    await user.click(screen.getByRole("button", { name: "Copy addresses" }));
    expect(await screen.findByText("Copied the addresses.")).toBeInTheDocument();
    expect(copied).toEqual([bcc.join(", ")]);
  });
});

describe("inviting and reminding", () => {
  it("makes the private link when the button is pressed", async () => {
    const user = userEvent.setup();
    clipboard();
    actions.createInvitationAction.mockResolvedValue({ ok: true, path: "/s/north/invite/abc", expiresAt: "2027-01-30T18:00:00Z" });
    render(<InviteButton sender={sender} email="t@school.test" clubs={["Chess Club"]} invited={false} />);
    await user.click(screen.getByRole("button", { name: "Invite t@school.test" }));
    const window = await screen.findByRole("dialog", { name: "Invitation" });
    expect(actions.createInvitationAction).toHaveBeenCalledWith("north", "t@school.test");
    expect(window).toHaveTextContent("You can edit the page of Chess Club.");
    expect(window).toHaveTextContent(`${location.origin}/s/north/invite/abc`);
    expect(window).toHaveTextContent("works until Jan 30, 2027");
    expect(actions.markInvitedAction).not.toHaveBeenCalled();
    await user.click(within(window).getByRole("button", { name: "Copy message" }));
    await waitFor(() => expect(actions.markInvitedAction).toHaveBeenCalledWith("north", ["t@school.test"]));
  });

  it("says why there is no invitation", async () => {
    const user = userEvent.setup();
    actions.createInvitationAction.mockResolvedValue({ ok: false, message: "This teacher isn’t waiting anymore. Refresh the page." });
    render(<InviteButton sender={sender} email="t@school.test" clubs={["Chess Club"]} invited />);
    await user.click(screen.getByRole("button", { name: "Invite again t@school.test" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("isn’t waiting anymore");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("reminds one club's teachers, or hides the addresses of many", async () => {
    const user = userEvent.setup();
    const { unmount } = render(<RemindButton sender={sender} year="2027-2028" emails={["a@school.test", "b@school.test"]} club={{ id: "c1", name: "Chess Club" }} />);
    await user.click(screen.getByRole("button", { name: "Remind Chess Club" }));
    const one = screen.getByRole("dialog", { name: "Remind the teachers of Chess Club" });
    expect(one).toHaveTextContent("Toa@school.test, b@school.test");
    expect(one).toHaveTextContent("/s/north/staff/activities/c1/edit");
    unmount();
    render(<RemindButton sender={sender} year="2027-2028" emails={["a@school.test", "b@school.test"]} />);
    await user.click(screen.getByRole("button", { name: "Write to all teachers" }));
    expect(screen.getByRole("dialog", { name: "Remind the teachers of these clubs" })).toHaveTextContent("Bcca@school.test, b@school.testNobody sees the others’ addresses.");
  });
});

describe("the settings of the school", () => {
  it("forget a mistake once it is fixed", async () => {
    const user = userEvent.setup();
    school.saveSettingsAction.mockResolvedValueOnce({ ok: false, errors: { name: "Enter a name." } }).mockResolvedValueOnce({ ok: true, message: "Saved." });
    render(<SettingsForm schoolSlug="north" settings={{ name: "North High", timezone: "America/Chicago", staffDomains: ["school.test"], studentDomains: ["stu.school.test"], staffAdd: true, review: true }} />);
    const name = screen.getByLabelText("Name of the school");
    await user.clear(name);
    await user.click(screen.getByRole("button", { name: "Save" }));
    expect(await screen.findByText("Enter a name.")).toBeInTheDocument();
    expect(name).toHaveFocus();
    await user.type(name, "North High");
    await user.click(screen.getByRole("button", { name: "Save" }));
    expect(await screen.findByText("Saved.")).toBeInTheDocument();
    expect(screen.queryByText("Enter a name.")).not.toBeInTheDocument();
  });
});

describe("the lists of people", () => {
  const person = { userId: "u1", name: "Theo Teacher", email: "theo@school.test", isAdmin: false, isActive: true, clubs: [{ id: "c1", name: "Chess Club" }], alone: ["Chess Club"] };

  it("warn before a club loses its only teacher", async () => {
    const user = userEvent.setup();
    const confirm = vi.spyOn(window, "confirm").mockReturnValue(false);
    render(<StaffList schoolSlug="north" staff={[person]} myId="me" />);
    await user.click(screen.getByRole("button", { name: "Turn access off : Theo Teacher" }));
    expect(confirm.mock.calls[0]![0]).toContain("Nobody else can edit Chess Club, so that club needs another teacher.");
    expect(actions.setAccessAction).not.toHaveBeenCalled();
    confirm.mockReturnValue(true);
    await user.click(screen.getByRole("button", { name: "Turn access off : Theo Teacher" }));
    await waitFor(() => expect(actions.setAccessAction).toHaveBeenCalledWith("north", "u1", false));
    expect(await screen.findByText("Done.")).toBeInTheDocument();
  });

  it("have no buttons for the administrator's own access", () => {
    render(<StaffList schoolSlug="north" staff={[{ ...person, userId: "me", isAdmin: true }]} myId="me" />);
    expect(screen.getByRole("row", { name: /Theo Teacher \(you\)/ })).toBeInTheDocument();
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });

  it("keep the window open while an address is refused", async () => {
    const user = userEvent.setup();
    actions.fixEmailAction.mockResolvedValueOnce({ ok: false, message: "x@gmail.com is not a staff email address at this school." });
    render(<WaitingList sender={sender} teachers={[{ email: "teo@school.test", invitedAt: null, clubs: person.clubs }]} />);
    await user.click(screen.getByRole("button", { name: "Fix the address teo@school.test" }));
    const window = screen.getByRole("dialog", { name: "Fix the address" });
    await user.clear(within(window).getByLabelText("School email"));
    await user.type(within(window).getByLabelText("School email"), "x@gmail.com");
    await user.click(within(window).getByRole("button", { name: "Save" }));
    expect(await within(window).findByRole("alert")).toHaveTextContent("is not a staff email address");
    await waitFor(() => expect(within(window).getByRole("button", { name: "Save" })).toBeEnabled());
    await user.click(within(window).getByRole("button", { name: "Save" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(screen.getByText("Done.")).toBeInTheDocument();
  });
});
