import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { getStep } from "@/lib/activities/questionnaire";

const saveMock = vi.fn();
vi.mock("@/features/activities/actions", () => ({
  saveActivityStepAction: (...args: unknown[]) => saveMock(...args),
}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }) }));

import { StepForm } from "@/features/activities/step-form";

const dynamic = { activityTypeIds: [], categoryIds: [] };

function renderStep(stepNumber: number, defaults: Record<string, string | string[]> = {}, isPublished = false) {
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

describe("StepForm", () => {
  it("labels every field and marks only the essentials as required", () => {
    renderStep(5);
    expect(screen.getByLabelText(/Official school email for questions/)).toBeInTheDocument();
    expect(screen.queryAllByText("Required to publish")).toHaveLength(0);
  });

  it("has no manual save button: answers save automatically", () => {
    renderStep(2);
    expect(screen.getAllByText("Required to publish")).toHaveLength(2); // summary, individual or team
    expect(screen.queryByRole("button", { name: /save/i })).not.toBeInTheDocument();
    expect(screen.getByText("Changes save automatically.")).toBeInTheDocument();
  });

  it("shows an accessible error and does not save an invalid email", async () => {
    const user = userEvent.setup();
    renderStep(5);
    await user.type(screen.getByLabelText(/Official school email/), "nope");
    await user.click(screen.getByRole("button", { name: "Continue" }));
    const error = await screen.findByText("Enter an email address like name@school.org.");
    expect(screen.getByLabelText(/Official school email/)).toHaveAttribute("aria-invalid", "true");
    expect(screen.getByLabelText(/Official school email/).getAttribute("aria-describedby")).toContain(error.id);
    expect(saveMock).not.toHaveBeenCalled();
  });

  it("saves valid answers and shows when they were saved", async () => {
    const user = userEvent.setup();
    renderStep(5);
    await user.type(screen.getByLabelText(/Teacher, coach or sponsor/), "Ms. Patel");
    await user.click(screen.getByRole("button", { name: "Continue" }));
    await waitFor(() => expect(saveMock).toHaveBeenCalledTimes(1));
    expect(saveMock.mock.calls[0]?.[3]).toMatchObject({ sponsor_names: "Ms. Patel" });
    expect(await screen.findByText(/^Saved/)).toBeInTheDocument();
  });

  it("autosaves after a pause in typing", async () => {
    const user = userEvent.setup();
    renderStep(5);
    await user.type(screen.getByLabelText(/Teacher, coach or sponsor/), "Coach");
    await waitFor(() => expect(saveMock).toHaveBeenCalled(), { timeout: 3000 });
  });

  it("only asks to describe the join method when it is “Other”", async () => {
    const user = userEvent.setup();
    renderStep(6);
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

  it("won't save a published profile with a required answer cleared", async () => {
    const user = userEvent.setup();
    renderStep(2, { summary: "Chess for everyone." }, true);
    await user.clear(screen.getByLabelText(/One-sentence summary/));
    await user.click(screen.getByRole("button", { name: "Continue" }));
    expect(await screen.findByText(/required while this activity is published/)).toBeInTheDocument();
    expect(saveMock).not.toHaveBeenCalled();
  });

  it("shows a server error without losing the answers", async () => {
    saveMock.mockResolvedValue({ ok: false, message: "You don't have permission to change this activity." });
    const user = userEvent.setup();
    renderStep(5);
    await user.type(screen.getByLabelText(/Teacher, coach or sponsor/), "X");
    await user.click(screen.getByRole("button", { name: "Continue" }));
    expect(await screen.findByText(/Couldn't save/)).toBeInTheDocument();
    expect(screen.getByLabelText(/Teacher, coach or sponsor/)).toHaveValue("X");
  });
});
