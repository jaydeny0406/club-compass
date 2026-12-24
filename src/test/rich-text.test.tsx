import { render, screen } from "@testing-library/react";
import { RichText, toBlocks } from "@/components/activity/rich-text";

describe("text with bullets and links", () => {
  it("groups lines that start with a dash into a list", () => {
    expect(toBlocks("Each week:\n- Build\n- Fly\n\nEveryone is welcome.\nCome by!")).toEqual([
      { kind: "text", lines: ["Each week:"] },
      { kind: "list", lines: ["Build", "Fly"] },
      { kind: "text", lines: ["Everyone is welcome.", "Come by!"] },
    ]);
  });
  it("doesn't take a dash inside a sentence, or a minus sign, for a bullet", () => {
    expect(toBlocks("Kites - big and small\n-5 degrees")).toEqual([{ kind: "text", lines: ["Kites - big and small", "-5 degrees"] }]);
  });
  it("makes web addresses clickable without the punctuation after them", () => {
    render(<RichText text="Sign up (https://example.org/kites?a=1)." />);
    expect(screen.getByRole("link")).toHaveAttribute("href", "https://example.org/kites?a=1");
    expect(screen.getByRole("link")).toHaveAttribute("rel", "noopener noreferrer");
  });
  it("shows code from a document as plain text", () => {
    const { container } = render(<RichText text={'<img src=x onerror="alert(1)"> javascript:alert(1)'} />);
    expect(container.querySelector("img")).toBeNull();
    expect(container.querySelector("a")).toBeNull();
    expect(container).toHaveTextContent('<img src=x onerror="alert(1)"> javascript:alert(1)');
  });
});
