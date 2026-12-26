import { beforeEach, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { StaleDayDialog } from "@/components/StaleDayDialog";

const at = (hours: number, minutes = 0) => new Date(2026, 11, 23, hours, minutes);
const context = {
  isDayStale: true,
  dayStartTime: at(9),
  currentTask: { id: "b", title: "Search page", startTime: at(13) },
  tasks: [
    { id: "a", title: "Wireframes", startTime: at(9), endTime: at(12), duration: 3 * 3600000 },
    { id: "b", title: "Search page", startTime: at(13) },
  ],
  endDay: vi.fn(),
  discardDay: vi.fn(),
};
vi.mock("@/hooks/useTimeTracking", () => ({ useTimeTracking: () => context }));

beforeEach(() => vi.clearAllMocks());

// It had a Close button that did nothing.
it("offers only ways out that work", async () => {
  const user = userEvent.setup();
  render(<StaleDayDialog />);
  const dialog = screen.getByRole("alertdialog", { name: "Unfinished work day" });
  expect(dialog).toHaveAccessibleDescription(/started at 9:00 AM, and Search page has been running since 1:00 PM/);
  expect(screen.queryByRole("button", { name: "Close" })).not.toBeInTheDocument();
  await user.keyboard("{Escape}");
  expect(dialog).toBeInTheDocument();
});

// It used to fill in 11:59 PM, which added hours nobody worked.
it("asks when the work stopped, without a guess", async () => {
  const user = userEvent.setup();
  render(<StaleDayDialog />);
  const field = screen.getByLabelText("When did you stop?");
  expect(field).toHaveValue("");

  await user.click(screen.getByRole("button", { name: "End day" }));
  expect(context.endDay).not.toHaveBeenCalled();
  expect(field).toHaveFocus();
  expect(field).toHaveAccessibleDescription("Pick a time");

  fireEvent.change(field, { target: { value: "16:00" } });
  expect(screen.getByRole("status")).toHaveTextContent("That makes6h");
  await user.click(screen.getByRole("button", { name: "End day" }));
  expect(context.endDay).toHaveBeenCalledWith(at(16));
});

it("doesn't end the day before work already recorded", async () => {
  const user = userEvent.setup();
  render(<StaleDayDialog />);
  const field = screen.getByLabelText("When did you stop?");
  fireEvent.change(field, { target: { value: "12:30" } });
  expect(field).toHaveAccessibleDescription("Pick 1:00 PM or later");
  await user.click(screen.getByRole("button", { name: "End day" }));
  expect(context.endDay).not.toHaveBeenCalled();
});
