import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

const address = { path: "/s/nnhs/explore", query: "" };
vi.mock("next/navigation", () => ({ usePathname: () => address.path, useSearchParams: () => new URLSearchParams(address.query) }));

import { onRouterTransitionStart } from "@/instrumentation-client";
import { LoadingBar } from "@/components/layout/loading-bar";
import { PageError } from "@/components/layout/page-error";
import { ActionNotice } from "@/components/ui/action-notice";

describe("the line on top while a page loads", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    address.path = "/s/nnhs/explore";
    window.history.replaceState(null, "", address.path);
  });
  afterEach(() => vi.useRealTimers());

  const line = () => screen.queryByTestId("loading-bar");
  const wait = (ms: number) => act(() => vi.advanceTimersByTime(ms));

  it("shows when a page takes a moment, and goes away with the new page", () => {
    const { rerender } = render(<LoadingBar />);
    onRouterTransitionStart("/s/nnhs/saved");
    wait(150);
    expect(line()).toBeNull();
    wait(100);
    expect(line()).toBeInTheDocument();

    address.path = "/s/nnhs/saved";
    rerender(<LoadingBar />);
    expect(line()).toBeNull();
    wait(20_000);
    expect(line()).toBeNull();
  });

  it("stays away for another part of the same page", () => {
    render(<LoadingBar />);
    onRouterTransitionStart("/s/nnhs/explore#results");
    wait(1000);
    expect(line()).toBeNull();
  });

  it("doesn't stay forever when a link leads back to the same page", () => {
    render(<LoadingBar />);
    onRouterTransitionStart("/s/nnhs/admin");
    wait(1000);
    expect(line()).toBeInTheDocument();
    wait(15_000);
    expect(line()).toBeNull();
  });
});

describe("messages when something went wrong", () => {
  it("offers to try a page that failed again", async () => {
    const retry = vi.fn();
    render(<PageError error={new Error("secret reason")} retry={retry} />);
    expect(screen.getByRole("alert")).toHaveTextContent("Everything you saved before is still there.");
    expect(screen.getByRole("alert")).toHaveTextContent("tell your school's Club Compass administrator.");
    expect(screen.getByRole("alert")).not.toHaveTextContent("secret reason");
    await userEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(retry).toHaveBeenCalledOnce();
  });

  it("shows the code that is in the server's log too", () => {
    render(<PageError error={Object.assign(new Error("secret reason"), { digest: "1234567890" })} retry={vi.fn()} />);
    expect(screen.getByRole("alert")).toHaveTextContent("administrator and give them this code: 1234567890.");
  });

  it("scrolls to a refusal, and leaves the page where it is after a success", () => {
    const scroll = vi.spyOn(Element.prototype, "scrollIntoView");
    const { rerender } = render(<ActionNotice note={null} />);
    rerender(<ActionNotice note={{ ok: true, message: "Saved." }} />);
    expect(screen.getByText("Saved.")).toBeInTheDocument();
    expect(scroll).not.toHaveBeenCalled();
    rerender(<ActionNotice note={{ ok: false, message: "That name is taken." }} />);
    expect(screen.getByText("That name is taken.")).toBeInTheDocument();
    expect(scroll).toHaveBeenCalledOnce();
  });
});
