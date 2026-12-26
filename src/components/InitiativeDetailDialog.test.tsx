import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { InitiativeDetailDialog } from "@/components/InitiativeDetailDialog";
import type { DayRecord, Initiative, PlannedTask } from "@/contexts/TimeTrackingContext";

const HOUR = 60 * 60 * 1000;
const updatePlannedTask = vi.fn();
const projects = [{ id: "p1", name: "Website", client: "Acme" }];
const launch: Initiative = {
  id: "i1", projectId: "p1", name: "Launch site", goal: "Ship the new marketing site", status: "in_progress",
  startDate: "2026-12-01", deadlineType: "date", deadlineDate: "2027-03-31",
  createdAt: "2026-12-01T00:00:00.000Z", updatedAt: "2026-12-01T00:00:00.000Z",
};
const initiatives = [launch];
const pt = (overrides: Partial<PlannedTask> & { id: string; title: string }): PlannedTask => ({
  status: "todo", priority: 0, project: "Website", timeEntries: [], timeSpent: 0,
  createdAt: "2026-12-05T00:00:00.000Z", updatedAt: "2026-12-05T00:00:00.000Z", ...overrides,
});
const plannedTasks: PlannedTask[] = [
  pt({ id: "a", title: "Hero", status: "done", initiativeId: "i1", timeEntries: [{ taskId: "s1", duration: 0, date: "2026-12-10" }] }),
  pt({ id: "b", title: "Footer", status: "in_progress", initiativeId: "i1" }),
  pt({ id: "c", title: "Pricing page", timeEntries: [{ taskId: "s2", duration: 0, date: "2026-12-11" }] }),
  pt({ id: "d", title: "Old idea", createdAt: "2026-06-01T00:00:00.000Z" }),
  pt({ id: "e", title: "Shipped elsewhere", status: "done", createdAt: "2026-06-01T00:00:00.000Z" }),
];
const archivedDays: DayRecord[] = [{
  id: "d1", date: "Thu Dec 10 2026", totalDuration: 3 * HOUR,
  startTime: new Date("2026-12-10T09:00:00"), endTime: new Date("2026-12-11T17:00:00"),
  tasks: [
    { id: "s1", title: "Hero", startTime: new Date("2026-12-10T10:00:00"), duration: 2 * HOUR, project: "Website" },
    { id: "s2", title: "Pricing", startTime: new Date("2026-12-11T10:00:00"), duration: 1 * HOUR, project: "Website" },
  ],
}];

vi.mock("@/hooks/useTimeTracking", () => ({
  useTimeTracking: () => ({
    plannedTasks, projects, initiatives, archivedDays, tasks: [], categories: [],
    updatePlannedTask, addPlannedTask: vi.fn(),
  }),
}));

const renderDialog = (props: Partial<React.ComponentProps<typeof InitiativeDetailDialog>> = {}) =>
  render(
    <MemoryRouter>
      <InitiativeDetailDialog initiative={launch} open onOpenChange={vi.fn()} {...props} />
    </MemoryRouter>
  );

describe("InitiativeDetailDialog", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    // The week after the tracked time.
    vi.setSystemTime(new Date(2026, 11, 15, 12));
  });

  it("shows the goal, progress, and linked tasks, open ones first", () => {
    renderDialog();
    const dialog = screen.getByRole("dialog", { name: "Launch site" });
    expect(dialog).toHaveAccessibleDescription("Website, in progress, due Mar 31, 2027, 106 days left");
    expect(within(dialog).getByText("Ship the new marketing site")).toBeInTheDocument();
    expect(within(dialog).getByText(/1 of 2/)).toHaveTextContent("1 of 2 tasks done");
    const linked = within(within(dialog).getByRole("list", { name: "Linked tasks" })).getAllByRole("listitem");
    expect(linked.map((li) => li.textContent)).toEqual(["Footer, in progress", "Hero, done2h"]);
  });

  // Regression: an unprefixed overflow class lost to the panel's md:overflow-visible,
  // and 85vh ignored Safari's toolbars,
  // so on iPad the centered modal clipped below the viewport and could not scroll.
  it("scrolls within the viewport as a centered modal", () => {
    renderDialog();
    const dialog = screen.getByRole("dialog", { name: "Launch site" });
    expect(dialog).toHaveClass("md:overflow-hidden", "md:max-h-[calc(100dvh-1.5rem)]");
    // `initiatives.css` scrolls this part.
    expect(dialog.querySelector("[data-slot='initiative-detail']")).toBeInTheDocument();
  });

  it("unlinks a task", async () => {
    const user = userEvent.setup();
    renderDialog();
    await user.click(screen.getByRole("button", { name: "Unlink Footer" }));
    expect(updatePlannedTask).toHaveBeenCalledWith("b", { initiativeId: undefined });
    expect(screen.getByText('Unlinked "Footer".')).toBeInTheDocument();
  });

  it("offers unlinked open tasks from the project, suggested ones first, and links them", async () => {
    const user = userEvent.setup();
    renderDialog();
    expect(screen.queryByRole("region", { name: "Link existing tasks" })).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Link existing tasks" }));
    const section = screen.getByRole("region", { name: "Link existing tasks" });
    const items = within(section).getAllByRole("listitem").map((li) => li.textContent);
    expect(items[0]).toMatch(/Pricing page.*suggested/);
    expect(items[1]).toMatch(/Old idea/);
    expect(items.join()).not.toMatch(/Shipped elsewhere/);

    await user.click(within(section).getByRole("button", { name: "Link Pricing page" }));
    expect(updatePlannedTask).toHaveBeenCalledWith("c", { initiativeId: "i1" });
  });

  it("shows Edit only when an edit handler is given", async () => {
    const user = userEvent.setup();
    const onEdit = vi.fn();
    const { unmount } = renderDialog({ onEdit });
    await user.click(screen.getByRole("button", { name: "Edit initiative" }));
    expect(onEdit).toHaveBeenCalledWith(launch);
    unmount();

    renderDialog();
    expect(screen.queryByRole("button", { name: "Edit initiative" })).not.toBeInTheDocument();
  });

  it("opens a new task form preset to this initiative", async () => {
    const user = userEvent.setup();
    renderDialog();
    await user.click(screen.getByRole("button", { name: "Add task" }));
    expect(await screen.findByRole("dialog", { name: "New task" })).toBeInTheDocument();
  });

  it("shows the hours of linked tasks for all time, this week, and last week", () => {
    renderDialog();
    const figures = [...screen.getByRole("dialog").querySelectorAll("dl > div")].map((div) => div.textContent);
    expect(figures).toEqual(["All time2h", "This week0m", "Last week2h"]);
  });

  it("folds done tasks past the first three, and moves focus to the next one when they show", async () => {
    const user = userEvent.setup();
    const extra = ["f", "g", "h", "i"].map((id) => pt({ id, title: `Done ${id}`, status: "done", initiativeId: "i1" }));
    plannedTasks.push(...extra);
    try {
      renderDialog();
      expect(screen.queryByText(/^Done h/)).not.toBeInTheDocument();
      await user.click(screen.getByRole("button", { name: "Show 2 more done tasks" }));
      expect(screen.getByRole("button", { name: "Unlink Done h" })).toHaveFocus();
    } finally {
      plannedTasks.splice(-extra.length);
    }
  });
});
