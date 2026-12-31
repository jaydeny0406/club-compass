import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { getStep, type StepDef } from "@/lib/activities/questionnaire";
import { toFormValues } from "@/lib/activities/records";
import type { FormValues } from "@/lib/validation/activity";
import { fullClub } from "./club-record";

const saveMock = vi.fn();
const pushMock = vi.fn();
vi.mock("@/features/activities/actions", () => ({
  saveActivityStepAction: (...args: unknown[]) => saveMock(...args),
}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: (...args: unknown[]) => pushMock(...args), refresh: vi.fn() }) }));

import { StepForm } from "@/features/activities/step-form";

const dynamic = { activityTypeIds: ["t1"], categoryIds: ["c1", "c2", "c3"] };
/** The first step asks for the school's own formats and categories. */
const withOptions = (step: StepDef): StepDef => ({
  ...step,
  fields: step.fields.map((field) =>
    field.optionsFrom ? { ...field, options: (field.optionsFrom === "categories" ? dynamic.categoryIds : dynamic.activityTypeIds).map((id) => ({ value: id, label: id })) } : field,
  ),
});

const stepForm = (stepNumber: number, defaults: FormValues = {}, isPublished = false) => (
  <StepForm
    schoolSlug="nnhs"
    activityId="a1"
    step={withOptions(getStep(stepNumber)!)}
    dynamic={dynamic}
    defaultValues={defaults}
    isPublished={isPublished}
    prevHref={null}
    nextHref="/next"
  />
);
const renderStep = (...what: Parameters<typeof stepForm>) => render(stepForm(...what));

beforeEach(() => {
  saveMock.mockReset().mockResolvedValue({ ok: true, savedAt: "2026-11-28T20:00:00.000Z" });
  pushMock.mockReset();
});

// Leaving the form saves what is still waiting. That belongs to the test that typed it.
afterEach(async () => {
  cleanup();
  await new Promise((resolve) => setTimeout(resolve, 0));
});

describe("StepForm", () => {
  it("labels every field and marks only the essentials as required", () => {
    renderStep(5);
    expect(screen.getByLabelText(/^Website/)).toBeInTheDocument();
    expect(screen.queryAllByText("Required to publish")).toHaveLength(0);
  });

  it("has no manual save button: answers save automatically", () => {
    renderStep(2);
    expect(screen.getAllByText("Required to publish")).toHaveLength(2); // summary, individual or team
    expect(screen.queryByRole("button", { name: /save/i })).not.toBeInTheDocument();
    expect(screen.getByText("Changes save automatically.")).toBeInTheDocument();
  });

  it("shows an accessible error and does not save an invalid link", async () => {
    const user = userEvent.setup();
    renderStep(5);
    await user.type(screen.getByLabelText(/^Website/), "nope");
    await user.click(screen.getByRole("button", { name: "Continue" }));
    const error = await screen.findByText("Enter a full link starting with https://");
    // The button is at the end of the form: the keyboard goes to the answer that needs a change.
    expect(screen.getByLabelText(/^Website/)).toHaveFocus();
    expect(screen.getByLabelText(/^Website/)).toHaveAttribute("aria-invalid", "true");
    expect(screen.getByLabelText(/^Website/).getAttribute("aria-describedby")).toContain(error.id);
    expect(saveMock).not.toHaveBeenCalled();
  });

  it("saves valid answers and shows when they were saved", async () => {
    const user = userEvent.setup();
    renderStep(5);
    await user.type(screen.getByLabelText("Name, teacher, coach or sponsor 1"), "Ms. Patel");
    await user.type(screen.getByLabelText("Title (optional), teacher, coach or sponsor 1"), "Sponsor");
    await user.click(screen.getByRole("button", { name: "Continue" }));
    await waitFor(() => expect(saveMock).toHaveBeenCalledTimes(1));
    expect(saveMock.mock.calls[0]?.[3]).toMatchObject({ sponsors: [{ name: "Ms. Patel", title: "Sponsor" }] });
    expect(await screen.findByText(/^Saved/)).toBeInTheDocument();
  });

  it.each([
    ["sponsors", "teacher, coach or sponsor"],
    ["student_leaders", "student leader"],
  ])("has an optional school email for everyone in %s", async (field, noun) => {
    const user = userEvent.setup();
    renderStep(5, { [field]: [{ name: "Ms. Patel", title: "", email: "" }] });
    const email = screen.getByLabelText(`School email (optional), ${noun} 1`);

    await user.type(email, "nope");
    await user.click(screen.getByRole("button", { name: "Continue" }));
    expect(await screen.findByText("Enter email addresses like name@school.org.")).toBeInTheDocument();
    expect(screen.getByLabelText(`Name, ${noun} 1`)).toHaveFocus();
    expect(saveMock).not.toHaveBeenCalled();

    await user.clear(email);
    await user.type(email, "ms.patel@school.org");
    await user.click(screen.getByRole("button", { name: "Continue" }));
    await waitFor(() => expect(saveMock).toHaveBeenCalled());
    expect(saveMock.mock.calls.at(-1)?.[3]).toMatchObject({ [field]: [{ name: "Ms. Patel", email: "ms.patel@school.org" }] });
  });

  it("autosaves after a pause in typing", async () => {
    const user = userEvent.setup();
    renderStep(5);
    await user.type(screen.getByLabelText("Name, teacher, coach or sponsor 1"), "Coach");
    await waitFor(() => expect(saveMock).toHaveBeenCalled(), { timeout: 3000 });
  });

  it("gives each sponsor and student leader their own box, with add and remove buttons", async () => {
    const user = userEvent.setup();
    renderStep(5, { sponsors: [{ name: "Ms. Patel", title: "Head sponsor", email: "" }] });
    expect(screen.getByLabelText("Name, teacher, coach or sponsor 1")).toHaveValue("Ms. Patel");
    // Lists that are still empty start with one blank box.
    expect(screen.getByLabelText("Name, student leader 1")).toHaveValue("");

    await user.click(screen.getByRole("button", { name: "+ Add another teacher, coach or sponsor" }));
    await user.type(screen.getByLabelText("Name, teacher, coach or sponsor 2"), "Mr. Lee");
    await user.click(screen.getByRole("button", { name: "Remove teacher, coach or sponsor 1" }));
    expect(screen.getByLabelText("Name, teacher, coach or sponsor 1")).toHaveValue("Mr. Lee");
    expect(screen.queryByLabelText("Name, teacher, coach or sponsor 2")).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Continue" }));
    await waitFor(() => expect(saveMock).toHaveBeenCalled());
    expect(saveMock.mock.calls.at(-1)?.[3]).toMatchObject({ sponsors: [{ name: "Mr. Lee", title: "" }] });
  });

  it("autosaves when a person's box is removed", async () => {
    const user = userEvent.setup();
    renderStep(5, { sponsors: [{ name: "Ms. Patel", title: "", email: "" }, { name: "Mr. Lee", title: "", email: "" }] });
    await user.click(screen.getByRole("button", { name: "Remove teacher, coach or sponsor 2" }));
    await waitFor(() => expect(saveMock).toHaveBeenCalled(), { timeout: 3000 });
    expect(saveMock.mock.calls.at(-1)?.[3]).toMatchObject({ sponsors: [{ name: "Ms. Patel", title: "" }] });
  });

  it("says which answers are new, so that only those are saved", async () => {
    saveMock.mockResolvedValueOnce({ ok: true, savedAt: "2026-11-28T20:00:00.000Z" }).mockResolvedValueOnce({ ok: false, message: "It didn't work." });
    const user = userEvent.setup();
    renderStep(2, { summary: "Old.", typical_session: "We talk.", natures: ["ACADEMIC"] });
    const sent = () => saveMock.mock.calls.map((call) => call[4]);
    await user.type(screen.getByLabelText(/^Summary/), " New.");
    await waitFor(() => expect(sent()).toEqual([["summary"]]), { timeout: 3000 });
    await user.click(screen.getByLabelText("Competitive"));
    await waitFor(() => expect(sent()).toEqual([["summary"], ["natures"]]), { timeout: 3000 });
    // That one wasn't saved, so it is still new.
    await user.type(screen.getByLabelText(/typical meeting/), " A lot.");
    await user.click(screen.getByRole("button", { name: "Continue" }));
    await waitFor(() => expect(sent()).toEqual([["summary"], ["natures"], ["typical_session", "natures"]]));
  });

  it("saves right away when someone goes to another page", async () => {
    const user = userEvent.setup();
    const { unmount } = renderStep(5);
    await user.type(screen.getByLabelText("Name, teacher, coach or sponsor 1"), "Ms. Patel");
    unmount();
    await waitFor(() => expect(saveMock).toHaveBeenCalledOnce(), { timeout: 500 });
    expect(saveMock.mock.lastCall?.[3]).toMatchObject({ sponsors: [{ name: "Ms. Patel", title: "" }] });
  });

  describe("goes on with “Continue”", () => {
    /** With its categories in another order than in the form. */
    const [stem] = fullClub().categories;
    const answers = () => toFormValues({ ...fullClub(), categories: [stem!, { ...stem!, id: "c3", isPrimary: false }, { ...stem!, id: "c1", isPrimary: false }] });

    // What is stored can be newer by now: another teacher, or another tab.
    it.each([1, 2, 3, 5, 6])("without saving anything when nothing changed in step %i", async (number) => {
      const user = userEvent.setup();
      renderStep(number, answers(), true);
      await user.click(screen.getByRole("button", { name: "Continue" }));
      await waitFor(() => expect(pushMock).toHaveBeenCalledWith("/next"));
      expect(saveMock).not.toHaveBeenCalled();
    });

    it("without saving again what is saved already", async () => {
      const user = userEvent.setup();
      renderStep(2, answers());
      await user.type(screen.getByLabelText(/^Summary/), " Come and see.");
      expect(await screen.findByText(/^Saved/, {}, { timeout: 3000 })).toBeInTheDocument();
      await user.click(screen.getByRole("button", { name: "Continue" }));
      await waitFor(() => expect(pushMock).toHaveBeenCalledWith("/next"));
      expect(saveMock).toHaveBeenCalledOnce();
    });
  });

  describe("when newer answers arrive", () => {
    it("keeps the cursor in its box if they are the same", () => {
      const sponsors = [{ name: "Ms. Patel", title: "", email: "" }];
      const { rerender } = renderStep(5, { sponsors });
      const name = screen.getByLabelText("Name, teacher, coach or sponsor 1");
      name.focus();
      rerender(stepForm(5, { sponsors: structuredClone(sponsors) }));
      expect(name).toHaveFocus();
    });

    it("shows them, whatever kind of question it is", async () => {
      const user = userEvent.setup();
      const people = renderStep(5, { website_url: "", sponsors: [{ name: "Ms. Patel", title: "", email: "" }] });
      people.rerender(stepForm(5, { website_url: "https://chess.org", sponsors: [{ name: "Mr. Lee", title: "Coach", email: "" }, { name: "Ms. Patel", title: "", email: "" }] }));
      expect(screen.getByLabelText(/^Website/)).toHaveValue("https://chess.org");
      expect(screen.getByLabelText("Name, teacher, coach or sponsor 1")).toHaveValue("Mr. Lee");
      expect(screen.getByLabelText("Title (optional), teacher, coach or sponsor 1")).toHaveValue("Coach");
      expect(screen.getByLabelText("Name, teacher, coach or sponsor 2")).toHaveValue("Ms. Patel");
      cleanup();

      const joining = renderStep(6, { join_type: "OPEN", approx_participants: "12" });
      joining.rerender(stepForm(6, { join_type: "OTHER", join_type_other: "Ask Ms. Patel.", approx_participants: "20", join_window_end: "2027-01-15" }));
      expect(screen.getByRole("radio", { name: /^Other/ })).toBeChecked();
      expect(screen.getByLabelText("Describe how students join")).toHaveValue("Ask Ms. Patel.");
      expect(screen.getByLabelText(/^About how many members/)).toHaveValue(20);
      expect(screen.getByLabelText(/^Sign-up deadline/)).toHaveValue("2027-01-15");
      expect(saveMock).not.toHaveBeenCalled();
      // The next save has all of them.
      await user.type(screen.getByLabelText(/^About how many members/), "5");
      await user.click(screen.getByRole("button", { name: "Continue" }));
      await waitFor(() => expect(saveMock).toHaveBeenCalledOnce());
      expect(saveMock.mock.lastCall?.[3]).toMatchObject({ join_type: "OTHER", join_type_other: "Ask Ms. Patel.", approx_participants: "205", join_window_end: "2027-01-15" });
    });

    it("keeps what someone has typed since", async () => {
      const user = userEvent.setup();
      const { rerender } = renderStep(2, { summary: "Old.", natures: ["ACADEMIC"] });
      rerender(stepForm(2, { summary: "New.", natures: ["COMPETITIVE"] }));
      expect(screen.getByLabelText("Competitive")).toBeChecked();
      expect(screen.getByLabelText("Academic")).not.toBeChecked();
      expect(screen.getByText("1 / 200 words")).toBeInTheDocument();
      const summary = screen.getByLabelText(/^Summary/);
      await user.type(summary, " And more.");
      rerender(stepForm(2, { summary: "New.", natures: ["COMPETITIVE", "SOCIAL"] }));
      expect(summary).toHaveValue("New. And more.");
      await user.click(screen.getByRole("button", { name: "Continue" }));
      await waitFor(() => expect(saveMock).toHaveBeenCalled());
      expect(saveMock.mock.lastCall?.[3]).toMatchObject({ summary: "New. And more.", natures: ["COMPETITIVE"] });
    });
  });

  it("lists the ways to join, and only asks to describe one when it is “Other”", async () => {
    const user = userEvent.setup();
    renderStep(6);
    expect(screen.getByRole("radio", { name: "Open to anyone" })).toBeInTheDocument();
    expect(screen.queryByLabelText("Describe how students join")).not.toBeInTheDocument();
    await user.click(screen.getByRole("radio", { name: /^Other/ }));
    expect(screen.getByLabelText("Describe how students join")).toBeInTheDocument();
  });

  it("lets staff pick several styles for “Overall, this activity is…”", async () => {
    const user = userEvent.setup();
    renderStep(2);
    await user.click(screen.getByLabelText("Competitive"));
    await user.click(screen.getByLabelText("Academic"));
    await user.click(screen.getByRole("button", { name: "Continue" }));
    await waitFor(() => expect(saveMock).toHaveBeenCalled());
    expect(saveMock.mock.calls.at(-1)?.[3]).toMatchObject({ natures: ["COMPETITIVE", "ACADEMIC"] });
  });

  it("counts summary words as staff type, up to 200", async () => {
    const user = userEvent.setup();
    renderStep(2, { summary: "Chess for everyone." });
    expect(screen.getByText("3 / 200 words")).toBeInTheDocument();
    await user.type(screen.getByLabelText(/^Summary/), " Every Wednesday.");
    expect(screen.getByText("5 / 200 words")).toBeInTheDocument();
    expect(screen.getByLabelText(/^Summary/).tagName).toBe("TEXTAREA");
  });

  it("won't save a published profile with a required answer cleared", async () => {
    const user = userEvent.setup();
    renderStep(2, { summary: "Chess for everyone." }, true);
    await user.clear(screen.getByLabelText(/^Summary/));
    await user.click(screen.getByRole("button", { name: "Continue" }));
    expect(await screen.findByText(/required while this activity is published/)).toBeInTheDocument();
    expect(screen.getByLabelText(/^Summary/)).toHaveFocus();
    expect(saveMock).not.toHaveBeenCalled();
  });

  it("shows a server error without losing the answers", async () => {
    saveMock.mockResolvedValue({ ok: false, message: "You don't have permission to change this activity." });
    const user = userEvent.setup();
    renderStep(5);
    await user.type(screen.getByLabelText("Name, teacher, coach or sponsor 1"), "X");
    await user.click(screen.getByRole("button", { name: "Continue" }));
    expect(await screen.findByText(/Couldn't save/)).toBeInTheDocument();
    expect(screen.getByLabelText("Name, teacher, coach or sponsor 1")).toHaveValue("X");
  });
});
