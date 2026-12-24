import { useState } from "react";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ReturnFocus } from "@/components/ReturnFocus";

const Panels = () => {
  const [open, setOpen] = useState<"first" | "second" | null>(null);
  return (
    <>
      <button onClick={() => setOpen("first")}>Opener</button>
      {open === "first" && (
        <div>
          <ReturnFocus />
          <button onClick={() => setOpen("second")}>Go on</button>
        </div>
      )}
      {open === "second" && (
        <div>
          <ReturnFocus />
          <button onClick={() => setOpen(null)}>Close</button>
        </div>
      )}
    </>
  );
};

const press = (name: string) => {
  const button = screen.getByRole("button", { name });
  button.focus();
  fireEvent.click(button);
};

describe("ReturnFocus", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it("returns to what opened the first dialog when one hands over to another", () => {
    render(<Panels />);
    press("Opener");
    press("Go on");
    press("Close");
    act(() => vi.runAllTimers());
    expect(screen.getByRole("button", { name: "Opener" })).toHaveFocus();
  });
});
