import { act } from "react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { TooltipProvider } from "@/components/ui/tooltip";
import { PageTitleProvider } from "@/contexts/PageTitleContext";
import type { DayRecord } from "@/contexts/TimeTrackingContext";
import { usePageTitle } from "@/hooks/usePageTitle";
import Archive from "@/pages/Archive";

const HOUR = 3_600_000;
const YEAR = new Date().getFullYear();
const makeDay = (id: string, month: number, date: number, category: string, project: string, notes?: string): DayRecord => {
  const startTime = new Date(YEAR, month - 1, date, 9);
  const endTime = new Date(YEAR, month - 1, date, 11);
  return {
    id,
    date: startTime.toDateString(),
    totalDuration: 2 * HOUR,
    startTime,
    endTime,
    notes,
    tasks: [{ id: `${id}-t`, title: `Task ${id}`, startTime, endTime, duration: 2 * HOUR, category, project }],
  };
};

const context = vi.hoisted(() => ({ value: {} as Record<string, unknown> }));
vi.mock("@/hooks/useTimeTracking", () => ({ useTimeTracking: () => context.value }));
const mockToast = vi.hoisted(() => vi.fn());
vi.mock("@/hooks/use-toast", () => ({ toast: mockToast, useToast: () => ({ toast: mockToast }) }));

const Header = () => {
  const { description, actions } = usePageTitle();
  return (
    <header>
      <p>{description}</p>
      {actions}
    </header>
  );
};
const page = () => (
  <MemoryRouter>
    <TooltipProvider>
      <PageTitleProvider>
        <Header />
        <Archive />
      </PageTitleProvider>
    </TooltipProvider>
  </MemoryRouter>
);
const dayButton = (id: string) => {
  const day = (context.value.archivedDays as DayRecord[]).find((d) => d.id === id)!;
  return screen.getByRole("button", {
    name: day.startTime.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" }),
  });
};
const figure = (label: string) =>
  within(screen.getByLabelText("Totals")).getByText(label).nextElementSibling?.textContent;

describe("Archive page", () => {
  afterEach(() => vi.unstubAllGlobals());
  beforeEach(() => {
    vi.clearAllMocks();
    context.value = {
      tasks: [],
      archivedDays: [
        makeDay("a", 3, 10, "c1", "Alpha", "Good day"),
        makeDay("b", 3, 11, "c2", "Beta"),
        makeDay("c", 2, 5, "c1", "Alpha"),
      ],
      projects: [
        { id: "p1", name: "Alpha", client: "X", hourlyRate: 100 },
        { id: "p2", name: "Beta", client: "Y", hourlyRate: 50 },
      ],
      categories: [
        { id: "c1", name: "Design", color: "#00f" },
        { id: "c2", name: "Admin", color: "#0f0", isBillable: false },
      ],
      isDayStarted: false,
      loading: false,
      updateArchivedDay: vi.fn().mockResolvedValue(undefined),
      restoreArchivedDay: vi.fn(),
      deleteArchivedDay: vi.fn(),
      restoreDeletedArchivedDay: vi.fn(),
    };
  });

  it("loads older days only when asked, and says when it can't", async () => {
    const loadFullArchive = vi.fn().mockResolvedValueOnce(null);
    Object.assign(context.value, { archiveSince: new Date(YEAR, 1, 1), loadFullArchive });
    const { rerender } = render(page());
    expect(screen.getByText("Showing the last 14 days.")).toBeInTheDocument();
    expect(loadFullArchive).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole("button", { name: "Load older days" }));
    expect(screen.getByRole("alert")).toHaveTextContent("Couldn’t load them");

    loadFullArchive.mockResolvedValueOnce([]);
    await userEvent.click(screen.getByRole("button", { name: "Load older days" }));
    context.value = { ...context.value, archiveSince: null };
    rerender(page());
    expect(screen.queryByRole("button", { name: "Load older days" })).not.toBeInTheDocument();
    expect(screen.getByText("Older days loaded")).toBeInTheDocument();
  });

  it("offers older days when there are none in the last 14", () => {
    Object.assign(context.value, { archivedDays: [], archiveSince: new Date(YEAR, 1, 1), loadFullArchive: vi.fn() });
    render(page());
    expect(screen.getByText("No archived days in the last 14 days.")).toBeInTheDocument();
    expect(screen.queryByText(/No archived days yet/)).not.toBeInTheDocument();
  });

  it("shows the latest month, its totals, and the newest day open", () => {
    render(page());
    expect(screen.getByText("2 days in March")).toBeInTheDocument();
    expect(figure("Total")).toBe("4h");
    expect(figure("Billable")).toBe("2h");
    expect(figure("Not billable")).toBe("2h");
    expect(figure("Revenue")).toBe("$200.00");
    expect(dayButton("b")).toHaveAttribute("aria-expanded", "true");
    expect(dayButton("a")).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByText("Good day")).not.toBeInTheDocument();
  });

  it("opens and closes a day", async () => {
    const user = userEvent.setup();
    render(page());
    await user.click(dayButton("a"));
    expect(screen.getByText("Good day")).toBeInTheDocument();
    await user.click(dayButton("a"));
    expect(screen.queryByText("Good day")).not.toBeInTheDocument();
  });

  it("filters by category, and says how many days match", async () => {
    // Phones get the native select, which jsdom can operate.
    vi.stubGlobal("innerWidth", 390);
    const user = userEvent.setup();
    render(page());
    await user.click(screen.getByRole("button", { name: "Filter" }));
    await user.selectOptions(screen.getByLabelText("Category"), "Design");
    expect(screen.getByText("1 of 2 days in March")).toBeInTheDocument();
    expect(figure("Total")).toBe("2h");
  });

  it("opens the editor at the pressed task and marks the day saved afterwards", async () => {
    const user = userEvent.setup();
    render(page());
    await user.click(screen.getByRole("button", { name: "Edit Task b" }));
    const title = screen.getByDisplayValue("Task b");
    await waitFor(() => expect(title).toHaveFocus());
    await user.type(title, "!");
    await user.click(screen.getByRole("button", { name: "Save day" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(screen.getByText(/^Saved \d/)).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent(/saved \d/);
  });

  it("says so when a saved day moved out of the dates shown", async () => {
    const user = userEvent.setup();
    const { rerender } = render(page());
    await user.click(screen.getByRole("button", { name: "Edit day" }));
    fireEvent.change(screen.getByLabelText("Date"), { target: { value: `${YEAR}-01-04` } });
    await user.click(screen.getByRole("button", { name: "Save day" }));
    context.value = {
      ...context.value,
      archivedDays: (context.value.archivedDays as DayRecord[]).map((d) =>
        d.id === "b" ? { ...makeDay("b", 1, 4, "c2", "Beta") } : d
      ),
    };
    rerender(page());
    expect(await screen.findByText(/Jan 4 saved .* It's outside the days shown here\./)).toBeInTheDocument();
  });

  it("asks before deleting, then offers Undo", async () => {
    const user = userEvent.setup();
    render(page());
    await user.click(screen.getByRole("button", { name: /^More actions for/ }));
    await user.click(screen.getByRole("menuitem", { name: "Delete day" }));
    expect(context.value.deleteArchivedDay).not.toHaveBeenCalled();
    await user.click(await screen.findByRole("button", { name: "Delete day" }));
    expect(context.value.deleteArchivedDay).toHaveBeenCalledWith("b");
    expect(mockToast).toHaveBeenCalledWith(expect.objectContaining({ title: "Day deleted" }));
  });

  it("reopens a day, asking first when that would lose something", async () => {
    const user = userEvent.setup();
    const { rerender } = render(page());
    await user.click(screen.getByRole("button", { name: "Reopen day" }));
    expect(context.value.restoreArchivedDay).toHaveBeenCalledWith("b");

    context.value = { ...context.value, isDayStarted: true, restoreArchivedDay: vi.fn() };
    rerender(page());
    await user.click(screen.getByRole("button", { name: "Reopen day" }));
    expect(screen.getByRole("alertdialog")).toHaveTextContent("replaces the day you have open now");
    expect(context.value.restoreArchivedDay).not.toHaveBeenCalled();
    await user.click(within(screen.getByRole("alertdialog")).getByRole("button", { name: "Reopen day" }));
    expect(context.value.restoreArchivedDay).toHaveBeenCalledWith("b");
  });

  // An ended day that isn't posted yet isn't "started", so reopening another day erased it without asking.
  it("asks before replacing a day that ended but wasn't posted", async () => {
    context.value = { ...context.value, isDayStarted: false, tasks: [{ id: "t", title: "Unposted" }] };
    const user = userEvent.setup();
    render(page());
    await user.click(screen.getByRole("button", { name: "Reopen day" }));
    expect(screen.getByRole("alertdialog")).toHaveTextContent("haven't posted");
    expect(context.value.restoreArchivedDay).not.toHaveBeenCalled();
  });

  it("goes to a past day once it is added", async () => {
    const user = userEvent.setup();
    const { rerender } = render(page());
    await user.click(screen.getByRole("button", { name: "Add past day" }));
    context.value = {
      ...context.value,
      archivedDays: [...(context.value.archivedDays as DayRecord[]), makeDay("d", 1, 6, "c1", "Alpha")],
    };
    rerender(page());
    expect(await screen.findByText("1 day in January")).toBeInTheDocument();
  });

  it("prints every listed day in full", () => {
    render(page());
    act(() => void window.dispatchEvent(new Event("beforeprint")));
    expect(screen.getByText("Good day")).toBeInTheDocument();
    act(() => void window.dispatchEvent(new Event("afterprint")));
    expect(screen.queryByText("Good day")).not.toBeInTheDocument();
  });

  it("points to the Dashboard when nothing is archived", () => {
    context.value = { ...context.value, archivedDays: [] };
    render(page());
    expect(screen.getByRole("link", { name: "Go to the Dashboard" })).toBeInTheDocument();
  });
});
