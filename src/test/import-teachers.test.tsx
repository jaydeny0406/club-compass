import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

const actions = vi.hoisted(() => ({ addTeacherAction: vi.fn(), changeTeacherAction: vi.fn() }));
vi.mock("@/features/import/check-actions", () => actions);

import { describeEditors, TeacherList } from "@/features/import/club-teachers";
import type { ClubView, TeacherView } from "@/lib/import/club-view";

const teacher = (over: Partial<TeacherView> = {}): TeacherView => ({ name: "Mr. Lee", title: null, email: "lee@school.test", include: true, access: "account", isStaff: true, ...over });
const show = (...teachers: TeacherView[]) =>
  render(<TeacherList schoolSlug="north" club={{ id: "c1", name: "Kite Club", teachers } as ClubView} pending={false} run={(action) => void action()} />);

describe("who gets to edit a club from the document", () => {
  it("says when a teacher's access is turned off, and lets the administrator untick them", async () => {
    show(teacher({ access: "off" }));
    const box = screen.getByRole("checkbox", { name: /Mr\. Lee.*their access is turned off/ });
    expect(box).toBeChecked();
    await userEvent.click(box);
    expect(actions.changeTeacherAction).toHaveBeenCalledWith("north", "c1", 0, { include: false });
  });
  it("leaves out that teacher on the card", () => {
    expect(describeEditors([teacher({ access: "off" }), teacher({ name: "Ms. Day" })])).toBe("Ms. Day");
    expect(describeEditors([teacher({ access: "off" })])).toBeNull();
  });
  it("has nothing to choose for one who can edit the page already", () => {
    show(teacher({ access: "editor" }));
    expect(screen.getByRole("checkbox", { name: /can edit this page already/ })).toBeDisabled();
  });
});
