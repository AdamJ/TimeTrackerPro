import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { BoardTasks } from "@/components/today/BoardTasks";
import type { PlannedTask } from "@/contexts/TimeTrackingContext";

const startDayAndPullPlannedTask = vi.fn();
let plannedTasks: PlannedTask[] = [];

vi.mock("@/hooks/useTimeTracking", () => ({
  useTimeTracking: () => ({
    plannedTasks,
    categories: [],
    initiatives: [{ id: "i1", name: "Launch" }],
    isDayStarted: false,
    startDayAndPullPlannedTask,
  }),
}));

const makeTask = (overrides: Partial<PlannedTask>): PlannedTask =>
  ({
    id: "t1",
    title: "Task",
    status: "todo",
    priority: 1,
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
    timeEntries: [],
    timeSpent: 0,
    ...overrides,
  }) as PlannedTask;

const renderTasks = () =>
  render(
    <MemoryRouter>
      <BoardTasks />
    </MemoryRouter>,
  );

describe("BoardTasks", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    plannedTasks = [];
  });

  it("says so when nothing can be started, and still links to the board", () => {
    plannedTasks = [makeTask({ status: "done" })];
    renderTasks();
    expect(screen.getByText(/No open tasks on your board/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "All tasks" })).toHaveAttribute("href", "/tasks");
  });

  it("lists tasks in progress first, without done or blocked ones", () => {
    plannedTasks = [
      makeTask({ id: "a", title: "Todo task" }),
      makeTask({ id: "b", title: "Active task", status: "in_progress", priority: 2, timeSpent: 5400000, initiativeId: "i1" }),
      makeTask({ id: "c", title: "Blocked task", status: "blocked" }),
      makeTask({ id: "d", title: "Done task", status: "done" }),
    ];
    renderTasks();
    const items = screen.getAllByRole("listitem");
    expect(items).toHaveLength(2);
    expect(items[0]).toHaveTextContent(/Active task.*Launch.*1h 30m so far/);
    expect(items[1]).toHaveTextContent("Todo task");
  });

  it("starts the task, and the day with it", async () => {
    plannedTasks = [
      makeTask({ id: "a", title: "Todo task" }),
      makeTask({ id: "b", title: "Active task", status: "in_progress" }),
    ];
    renderTasks();
    await userEvent.click(screen.getByRole("button", { name: "Start Todo task" }));
    expect(startDayAndPullPlannedTask).toHaveBeenCalledWith("a");
    await userEvent.click(screen.getByRole("button", { name: "Resume Active task" }));
    expect(startDayAndPullPlannedTask).toHaveBeenCalledWith("b");
  });

  it("shows four, and says how many there are", () => {
    plannedTasks = Array.from({ length: 7 }, (_, i) => makeTask({ id: `t${i}`, title: `Task ${i}`, priority: i }));
    renderTasks();
    expect(screen.getAllByRole("listitem")).toHaveLength(4);
    expect(screen.getByRole("link", { name: "All 7 open tasks" })).toBeInTheDocument();
  });
});
