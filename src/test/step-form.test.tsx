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
  it("labels every field and marks required ones", () => {
    renderStep(7);
    expect(screen.getByLabelText(/Official school email for questions/)).toBeInTheDocument();
    expect(screen.getAllByText("Required to publish")).toHaveLength(2);
  });

  it("shows an accessible error and does not save an invalid email", async () => {
    const user = userEvent.setup();
    renderStep(7);
    await user.type(screen.getByLabelText(/Official school email/), "nope");
    await user.click(screen.getByRole("button", { name: "Save draft" }));
    const error = await screen.findByText("Enter an email address like name@school.org.");
    expect(screen.getByLabelText(/Official school email/)).toHaveAttribute("aria-invalid", "true");
    expect(screen.getByLabelText(/Official school email/).getAttribute("aria-describedby")).toContain(error.id);
    expect(saveMock).not.toHaveBeenCalled();
  });

  it("saves valid answers and shows when they were saved", async () => {
    const user = userEvent.setup();
    renderStep(7);
    await user.type(screen.getByLabelText(/Teacher, coach or sponsor/), "Ms. Patel");
    await user.click(screen.getByRole("button", { name: "Save draft" }));
    await waitFor(() => expect(saveMock).toHaveBeenCalledTimes(1));
    expect(saveMock.mock.calls[0]?.[3]).toMatchObject({ sponsor_names: "Ms. Patel" });
    expect(await screen.findByText(/^Saved/)).toBeInTheDocument();
  });

  it("autosaves after a pause in typing", async () => {
    const user = userEvent.setup();
    renderStep(7);
    await user.type(screen.getByLabelText(/Teacher, coach or sponsor/), "Coach");
    await waitFor(() => expect(saveMock).toHaveBeenCalled(), { timeout: 3000 });
  });

  it("only shows fee details when there are fees", async () => {
    const user = userEvent.setup();
    renderStep(8);
    expect(screen.queryByLabelText("Fee amount in dollars")).not.toBeInTheDocument();
    await user.click(screen.getByLabelText("Yes, there are fees"));
    expect(screen.getByLabelText("Fee amount in dollars")).toBeInTheDocument();
  });

  it("won't save a published profile with a required answer cleared", async () => {
    const user = userEvent.setup();
    renderStep(7, { sponsor_names: "Ms. Patel", contact_email: "p@school.org" }, true);
    await user.clear(screen.getByLabelText(/Teacher, coach or sponsor/));
    await user.click(screen.getByRole("button", { name: "Save draft" }));
    expect(await screen.findByText(/required while this activity is published/)).toBeInTheDocument();
    expect(saveMock).not.toHaveBeenCalled();
  });

  it("shows a server error without losing the answers", async () => {
    saveMock.mockResolvedValue({ ok: false, message: "You don't have permission to change this activity." });
    const user = userEvent.setup();
    renderStep(7);
    await user.type(screen.getByLabelText(/Teacher, coach or sponsor/), "X");
    await user.click(screen.getByRole("button", { name: "Save draft" }));
    expect(await screen.findByText(/Couldn't save/)).toBeInTheDocument();
    expect(screen.getByLabelText(/Teacher, coach or sponsor/)).toHaveValue("X");
  });
});
