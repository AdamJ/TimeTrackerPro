import { expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { StaleDayDialog } from "@/components/StaleDayDialog";

const context = {
  isDayStale: true,
  dayStartTime: new Date(2026, 11, 23, 9),
  tasks: [],
  endDay: vi.fn(),
  discardDay: vi.fn(),
};
vi.mock("@/hooks/useTimeTracking", () => ({ useTimeTracking: () => context }));

// It had a Close button that did nothing.
it("offers only ways out that work", async () => {
  const user = userEvent.setup();
  render(<StaleDayDialog />);
  const dialog = screen.getByRole("alertdialog", { name: "Unfinished Work Day" });
  expect(screen.queryByRole("button", { name: "Close" })).not.toBeInTheDocument();
  await user.keyboard("{Escape}");
  expect(dialog).toBeInTheDocument();
  await user.click(screen.getByRole("button", { name: /End Day at/ }));
  expect(context.endDay).toHaveBeenCalledWith(new Date(2026, 11, 23, 23, 59));
});
