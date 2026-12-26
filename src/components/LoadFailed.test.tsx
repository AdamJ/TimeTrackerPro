import { expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { LoadFailed } from "@/components/LoadFailed";

const retryLoad = vi.fn();
vi.mock("@/hooks/useTimeTracking", () => ({ useTimeTracking: () => ({ retryLoad }) }));

it("explains the failed load and tries again when asked", async () => {
  render(<LoadFailed />);
  expect(screen.getByRole("alert")).toHaveTextContent("couldn't get your latest time");
  await userEvent.click(screen.getByRole("button", { name: "Try again" }));
  expect(retryLoad).toHaveBeenCalledOnce();
});
