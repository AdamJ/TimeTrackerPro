import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { DiscardDayButton } from "@/components/DiscardDayButton";

describe("DiscardDayButton", () => {
  it("says what would be lost and asks before discarding", async () => {
    const onDiscard = vi.fn();
    const user = userEvent.setup();
    render(<DiscardDayButton taskCount={2} trackedMs={5_220_000} onDiscard={onDiscard} />);

    await user.click(screen.getByRole("button", { name: "Discard day" }));
    expect(screen.getByRole("alertdialog")).toHaveTextContent("deletes 2 tasks and 1h 27m");
    await user.click(screen.getByRole("button", { name: "Keep the day" }));
    expect(onDiscard).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Discard day" })).toHaveFocus();

    await user.click(screen.getByRole("button", { name: "Discard day" }));
    await user.click(screen.getByRole("button", { name: "Discard day" }));
    expect(onDiscard).toHaveBeenCalledOnce();
  });

  it("doesn't ask when there are no tasks to lose", async () => {
    const onDiscard = vi.fn();
    const user = userEvent.setup();
    render(<DiscardDayButton taskCount={0} trackedMs={0} onDiscard={onDiscard} />);
    await user.click(screen.getByRole("button", { name: "Discard day" }));
    expect(onDiscard).toHaveBeenCalledOnce();
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
  });
});
