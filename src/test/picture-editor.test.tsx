import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

const actions = vi.hoisted(() => ({ savePictureAction: vi.fn(), removePictureAction: vi.fn() }));
vi.mock("@/features/pictures/actions", () => actions);
const prepare = vi.hoisted(() => ({ openPhoto: vi.fn(), closePhoto: vi.fn(), makePictures: vi.fn() }));
vi.mock("@/features/pictures/prepare", () => prepare);

import { PictureEditor } from "@/features/pictures/picture-editor";

const PICTURE = { activityId: "00000000-0000-4000-c000-000000000001", key: "aaaaaaaa-0000-4000-8000-000000000001" };
const photo = (src: string, width = 3000, height = 4000) => ({ src, width, height });
const file = (name: string) => new File(["x"], name, { type: "image/jpeg" });

function show(picture: typeof PICTURE | null = null) {
  const sent = vi.fn((e: React.FormEvent) => e.preventDefault());
  render(
    <form onSubmit={sent}>
      <PictureEditor schoolSlug="nnhs" activityId={PICTURE.activityId} activityName="Kite Club" picture={picture} />
    </form>,
  );
  return { user: userEvent.setup(), sent };
}
const choose = (user: ReturnType<typeof userEvent.setup>, name: string) => user.upload(screen.getByTestId("picture-file"), file(name));
const dialog = () => screen.findByRole("dialog");
const button = (name: string) => screen.getByRole("button", { name });

beforeEach(() => {
  vi.resetAllMocks();
  prepare.makePictures.mockResolvedValue({ large: new Blob(["large"]), small: new Blob(["small"]) });
  actions.savePictureAction.mockResolvedValue({ ok: true, oldIsLeft: false });
  actions.removePictureAction.mockResolvedValue({ ok: true });
});

describe("PictureEditor", () => {
  it("asks whether everyone may be shown before it saves the part that was chosen", async () => {
    prepare.openPhoto.mockResolvedValue(photo("blob:tall"));
    const { user, sent } = show();
    expect(screen.queryByRole("img")).not.toBeInTheDocument();
    await choose(user, "team.jpg");
    const window = within(await dialog());
    await user.click(window.getByRole("button", { name: "Use this picture" }));
    const allowed = window.getByRole("checkbox", { name: "Everyone in this picture is allowed to be shown" });
    expect(window.getByText(/^Tick this first\./)).toBeInTheDocument();
    expect(allowed).toHaveFocus();
    expect(prepare.makePictures).not.toHaveBeenCalled();

    // Enter in this window must not send the form around it.
    await user.keyboard("{Enter}");
    expect(sent).not.toHaveBeenCalled();
    await user.click(allowed);
    expect(window.queryByText(/^Tick this first\./)).not.toBeInTheDocument();
    await user.click(window.getByRole("button", { name: "Use this picture" }));

    expect(await screen.findByText("Your picture is saved.")).toBeInTheDocument();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(prepare.makePictures).toHaveBeenCalledWith(photo("blob:tall"), 0.5);
    const [school, club, answers] = actions.savePictureAction.mock.calls[0] as [string, string, FormData];
    expect([school, club, answers.get("allowed")]).toEqual(["nnhs", PICTURE.activityId, "yes"]);
    expect([answers.get("large"), answers.get("small")].every((picture) => picture instanceof Blob)).toBe(true);
    await waitFor(() => expect(prepare.closePhoto).toHaveBeenCalledWith(photo("blob:tall")));
  });

  it("lets a tall photo move up and down, and a wide one left and right", async () => {
    prepare.openPhoto.mockResolvedValueOnce(photo("blob:tall")).mockResolvedValueOnce(photo("blob:wide", 4000, 1000)).mockResolvedValueOnce(photo("blob:fits", 1920, 1080));
    const { user } = show();
    await choose(user, "tall.jpg");
    expect(await screen.findByRole("slider", { name: "Move the picture up or down" })).toHaveValue("50");
    await choose(user, "wide.jpg");
    expect(await screen.findByRole("slider", { name: "Move the picture left or right" })).toBeInTheDocument();
    await choose(user, "fits.jpg");
    await waitFor(() => expect(screen.queryByRole("slider")).not.toBeInTheDocument());
  });

  it("asks again for another picture", async () => {
    prepare.openPhoto.mockResolvedValueOnce(photo("blob:one")).mockResolvedValueOnce(photo("blob:two"));
    const { user } = show();
    await choose(user, "one.jpg");
    await user.click(await screen.findByRole("checkbox"));
    await choose(user, "two.jpg");
    await waitFor(() => expect(within(screen.getByRole("dialog")).getByRole("img")).toHaveAttribute("src", "blob:two"));
    expect(screen.getByRole("checkbox")).not.toBeChecked();
  });

  it("says what is wrong with a file, and keeps the picture that was open", async () => {
    prepare.openPhoto.mockRejectedValueOnce(new Error("not a picture")).mockResolvedValueOnce(photo("blob:tiny", 300, 200));
    const { user } = show();
    await choose(user, "report.pdf.jpg");
    expect(await screen.findByRole("alert")).toHaveTextContent("This file can’t be opened here. Choose a JPG or PNG picture.");
    await choose(user, "tiny.jpg");
    expect(await screen.findByText(/at least 640 pixels wide/)).toBeInTheDocument();
    expect(prepare.closePhoto).toHaveBeenCalledWith(photo("blob:tiny", 300, 200));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();

    prepare.openPhoto.mockResolvedValueOnce(photo("blob:good")).mockRejectedValueOnce(new Error("not a picture"));
    await choose(user, "good.jpg");
    const window = within(await dialog());
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    await choose(user, "broken.jpg");
    expect(await window.findByRole("alert")).toHaveTextContent("can’t be opened here");
    expect(window.getByRole("img")).toHaveAttribute("src", "blob:good");
    // It doesn't matter anymore once the window is closed.
    await user.click(window.getByRole("button", { name: "Close" }));
    await waitFor(() => expect(screen.queryByRole("alert")).not.toBeInTheDocument());
  });

  it("keeps the window open when saving doesn't work", async () => {
    prepare.openPhoto.mockResolvedValue(photo("blob:tall"));
    actions.savePictureAction.mockRejectedValueOnce(new Error("offline")).mockResolvedValueOnce({ ok: false, message: "You don't have permission to change this activity." });
    const { user } = show(PICTURE);
    await choose(user, "team.jpg");
    const window = within(await dialog());
    expect(window.getByRole("heading", { name: "Change the picture" })).toBeInTheDocument();
    await user.click(window.getByRole("checkbox"));
    await user.click(window.getByRole("button", { name: "Use this picture" }));
    expect(await window.findByRole("alert")).toHaveTextContent("We couldn't reach the server.");
    await waitFor(() => expect(window.getByRole("button", { name: "Use this picture" })).toBeEnabled());
    await user.click(window.getByRole("button", { name: "Use this picture" }));
    expect(await window.findByText("You don't have permission to change this activity.")).toBeInTheDocument();
    expect(screen.queryByText("Your picture is saved.")).not.toBeInTheDocument();
  });

  it("says when the picture before couldn't be deleted", async () => {
    prepare.openPhoto.mockResolvedValue(photo("blob:tall"));
    actions.savePictureAction.mockResolvedValue({ ok: true, oldIsLeft: true });
    const { user } = show(PICTURE);
    await choose(user, "team.jpg");
    const window = within(await dialog());
    await user.click(window.getByRole("checkbox"));
    await user.click(window.getByRole("button", { name: "Use this picture" }));
    expect(await screen.findByText(/^Your picture is saved, but the old one couldn’t be deleted\. To delete it too, remove the picture/)).toBeInTheDocument();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("asks before it removes a picture", async () => {
    const { user } = show(PICTURE);
    expect(screen.getByRole("img", { name: "Picture of Kite Club" })).toHaveAttribute("src", `/pictures/${PICTURE.activityId}/${PICTURE.key}-small.jpg`);
    const confirm = vi.spyOn(window, "confirm").mockReturnValueOnce(false).mockReturnValueOnce(true);
    await user.click(button("Remove picture"));
    expect(actions.removePictureAction).not.toHaveBeenCalled();
    await user.click(button("Remove picture"));
    expect(confirm).toHaveBeenLastCalledWith("Remove the picture of Kite Club?");
    expect(actions.removePictureAction).toHaveBeenCalledWith("nnhs", PICTURE.activityId);
    expect(await screen.findByText("The picture is gone.")).toBeInTheDocument();
  });
});
