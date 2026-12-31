import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { getStep } from "@/lib/activities/questionnaire";
import type { FormValues } from "@/lib/validation/activity";

const saveMock = vi.fn();
vi.mock("@/features/activities/actions", () => ({
  saveActivityStepAction: (...args: unknown[]) => saveMock(...args),
}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }) }));

import { StepForm } from "@/features/activities/step-form";

const dynamic = { activityTypeIds: [], categoryIds: [] };

function renderStep(stepNumber: number, defaults: FormValues = {}, isPublished = false) {
  return render(
    <StepForm
      schoolSlug="nnhs"
      activityId="a1"
      step={getStep(stepNumber)!}
      dynamic={dynamic}
      defaultValues={defaults}
      isPublished={isPublished}
      prevHref={null}
      nextHref="/next"
    />,
  );
}

beforeEach(() => {
  saveMock.mockReset();
  saveMock.mockResolvedValue({ ok: true, savedAt: "2026-11-28T20:00:00.000Z" });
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

  it("saves right away when someone goes to another page", async () => {
    const user = userEvent.setup();
    const { unmount } = renderStep(5);
    await user.type(screen.getByLabelText("Name, teacher, coach or sponsor 1"), "Ms. Patel");
    unmount();
    await waitFor(() => expect(saveMock).toHaveBeenCalledOnce(), { timeout: 500 });
    expect(saveMock.mock.lastCall?.[3]).toMatchObject({ sponsors: [{ name: "Ms. Patel", title: "" }] });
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
