import { act } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { FoldedText } from "@/components/archive/FoldedText";

const LINE = 20;
const originalObserver = window.ResizeObserver;
let height = 0;
let resize: () => void;

const folded = () => document.querySelector("[data-folded]");
const renderText = () =>
  render(<FoldedText content={"First line\n\n[The brief](https://example.com)"} label="the notes for Mon, Mar 1" />);

describe("FoldedText", () => {
  beforeEach(() => {
    vi.spyOn(HTMLElement.prototype, "offsetHeight", "get").mockImplementation(() => height);
    const real = window.getComputedStyle;
    vi.spyOn(window, "getComputedStyle").mockImplementation((element, pseudo) => {
      const style = real(element, pseudo);
      Object.defineProperty(style, "lineHeight", { value: `${LINE}px`, configurable: true });
      return style;
    });
    // The mock in `test-setup.ts` can't be redefined, only replaced.
    window.ResizeObserver = class {
      constructor(callback: ResizeObserverCallback) {
        resize = () => callback([], this);
      }
      observe() {}
      unobserve() {}
      disconnect() {}
    };
  });
  afterEach(() => {
    vi.restoreAllMocks();
    window.ResizeObserver = originalObserver;
  });

  it("shows short text whole, with no button", () => {
    height = 5 * LINE;
    renderText();
    expect(folded()).toBeNull();
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });

  it("folds long text, and opens and folds it again", async () => {
    height = 9 * LINE;
    const user = userEvent.setup();
    renderText();
    expect(folded()).not.toBeNull();
    await user.click(screen.getByRole("button", { name: "Show more of the notes for Mon, Mar 1" }));
    expect(folded()).toBeNull();
    await user.click(screen.getByRole("button", { name: "Show less of the notes for Mon, Mar 1" }));
    expect(folded()).not.toBeNull();
  });

  it("opens when a link inside gets focus", async () => {
    height = 9 * LINE;
    const user = userEvent.setup();
    renderText();
    await user.tab();
    expect(screen.getByRole("link", { name: "The brief" })).toHaveFocus();
    expect(folded()).toBeNull();
  });

  it("measures again when the width changes", () => {
    height = 5 * LINE;
    renderText();
    height = 9 * LINE;
    act(() => resize());
    expect(folded()).not.toBeNull();
  });
});
