import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { Dialog, DialogContent, DialogFooter, DialogTitle } from "@/components/ui/dialog";
import { revealField } from "@/components/ui/full-screen-panel";

let isMobile = true;
let visible = { top: 0, height: 600 };
vi.mock("@/hooks/use-mobile", () => ({ useIsMobile: () => isMobile }));
vi.mock("@/hooks/useVisualViewport", () => ({
  useVisualViewport: (enabled: boolean) => (enabled ? visible : null),
}));

const FOOTER_HEIGHT = 61;
const scrollIntoView = vi.fn();
const box = (top: number, bottom: number) => ({ top, bottom }) as DOMRect;

const form = () => (
  <Dialog open>
    <DialogContent aria-describedby={undefined}>
      <DialogTitle>Title</DialogTitle>
      <label htmlFor="first">First</label>
      <input id="first" />
      <label htmlFor="second">Second</label>
      <input id="second" />
      <DialogFooter data-testid="footer">
        <button type="button">Save</button>
      </DialogFooter>
    </DialogContent>
  </Dialog>
);

describe("full-screen panel keeps the focused field in view", () => {
  const originalScrollIntoView = Element.prototype.scrollIntoView;

  beforeEach(() => {
    isMobile = true;
    visible = { top: 0, height: 600 };
    scrollIntoView.mockClear();
    Element.prototype.scrollIntoView = scrollIntoView;
    // jsdom has no layout: the first field sits at 224-268, the second at 400-444.
    vi.spyOn(HTMLElement.prototype, "offsetHeight", "get").mockReturnValue(FOOTER_HEIGHT);
    vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(function (this: Element) {
      if (this.id === "first") return box(224, 268);
      if (this.id === "second") return box(400, 444);
      return box(0, visible.height);
    });
  });

  afterEach(() => {
    Element.prototype.scrollIntoView = originalScrollIntoView;
    vi.restoreAllMocks();
  });

  it("scrolls the focused field clear of the footer when the keyboard shrinks the panel", () => {
    const { rerender } = render(form());
    act(() => screen.getByLabelText("First").focus());
    expect(scrollIntoView).not.toHaveBeenCalled();

    visible = { top: 0, height: 268 };
    rerender(form());

    expect(scrollIntoView.mock.contexts).toEqual([screen.getByLabelText("First")]);
    expect(scrollIntoView).toHaveBeenCalledWith({ block: "center" });
    expect(screen.getByRole("dialog").style.scrollPaddingBottom).toBe(`${FOOTER_HEIGHT}px`);
  });

  it("scrolls when focus moves to a field that is out of view", () => {
    visible = { top: 0, height: 410 };
    render(form());
    fireEvent.focus(screen.getByLabelText("First"));
    expect(scrollIntoView).not.toHaveBeenCalled();
    fireEvent.focus(screen.getByLabelText("Second"));
    expect(scrollIntoView.mock.contexts).toEqual([screen.getByLabelText("Second")]);
  });

  it("leaves buttons and centered (wide screen) dialogs alone", () => {
    visible = { top: 0, height: 100 };
    const { unmount } = render(form());
    scrollIntoView.mockClear();
    fireEvent.focus(screen.getByRole("button", { name: "Save" }));
    expect(scrollIntoView).not.toHaveBeenCalled();
    unmount();

    isMobile = false;
    render(form());
    fireEvent.focus(screen.getByLabelText("Second"));
    revealField(screen.getByLabelText("Second"));
    expect(scrollIntoView).not.toHaveBeenCalled();
  });

  it("does not animate the panel height, so it keeps up with the keyboard", () => {
    render(form());
    expect(screen.getByRole("dialog")).toHaveClass("transition-none");
  });

  it("puts footer buttons in one row, wrapping the main action on top", () => {
    render(form());
    const footer = screen.getByTestId("footer");
    expect(footer).toHaveClass("flex-row", "flex-wrap-reverse");
    expect(footer).not.toHaveClass("flex-col-reverse");
  });
});
