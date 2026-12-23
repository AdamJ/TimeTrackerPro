import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { NewTaskForm } from "@/components/NewTaskForm";
import type { Initiative, PlannedTask } from "@/contexts/TimeTrackingContext";

let isMobile = true;
const pullPlannedTaskToDay = vi.fn();
const addPlannedTaskToDay = vi.fn();
const pt = (overrides: Partial<PlannedTask> & { id: string; title: string }): PlannedTask => ({
  status: "todo", priority: 0, timeEntries: [], timeSpent: 0,
  createdAt: "2026-12-01T00:00:00.000Z", updatedAt: "2026-12-01T00:00:00.000Z", ...overrides,
});
const allPlannedTasks: PlannedTask[] = [
  pt({ id: "a", title: "Write copy", project: "Website", initiativeId: "i1" }),
  pt({ id: "b", title: "Build hero", status: "in_progress" }),
  pt({ id: "c", title: "Shipped", status: "done" }),
];
let plannedTasks = allPlannedTasks;
const initiatives: Initiative[] = [{
  id: "i1", projectId: "p1", name: "Launch site", goal: "", status: "in_progress",
  deadlineType: "date", deadlineDate: "2027-03-31",
  createdAt: "2026-12-01T00:00:00.000Z", updatedAt: "2026-12-01T00:00:00.000Z",
}];
const projects = [{ id: "p1", name: "Website", client: "Acme" }];
const categories: never[] = [];

vi.mock("@/hooks/useTimeTracking", () => ({
  useTimeTracking: () => ({
    projects, categories, plannedTasks, initiatives, pullPlannedTaskToDay, addPlannedTaskToDay,
  }),
}));
vi.mock("@/hooks/use-mobile", () => ({ useIsMobile: () => isMobile }));

describe("NewTaskForm from a board task", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    isMobile = true;
    plannedTasks = allPlannedTasks;
  });

  it("opens on phones with focus on the dialog, so the keyboard does not hide the picker", async () => {
    const user = userEvent.setup();
    render(<NewTaskForm onSubmit={vi.fn()} defaultOpen />);
    expect(screen.getByRole("dialog")).toHaveFocus();

    // Changing your mind about a board task does not open the keyboard either.
    await user.selectOptions(screen.getByLabelText("From board task"), "a");
    await user.selectOptions(screen.getByLabelText("From board task"), "new");
    expect(screen.getByLabelText(/task title/i)).not.toHaveFocus();
  });

  it("still focuses the title on phones when there is no board task to pick", () => {
    plannedTasks = [];
    render(<NewTaskForm onSubmit={vi.fn()} defaultOpen />);
    expect(screen.getByLabelText(/task title/i)).toHaveFocus();
  });

  it("still focuses the title on wider screens", () => {
    isMobile = false;
    render(<NewTaskForm onSubmit={vi.fn()} defaultOpen />);
    expect(screen.getByLabelText(/task title/i)).toHaveFocus();
  });

  it("lists open board tasks, in progress first, and defaults to a new task", () => {
    render(<NewTaskForm onSubmit={vi.fn()} defaultOpen />);
    const select = screen.getByLabelText("From board task") as HTMLSelectElement;
    expect(Array.from(select.options).map((o) => o.textContent)).toEqual([
      "None (new task)",
      "Build hero (In progress)",
      "Write copy",
    ]);
    expect(screen.getByLabelText(/task title/i)).toBeInTheDocument();
  });

  it("starts a to-do board task, naming its initiative, without creating a new task", async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();
    const onStarted = vi.fn();
    render(<NewTaskForm onSubmit={onSubmit} onPlannedTaskStarted={onStarted} defaultOpen />);
    await user.selectOptions(screen.getByLabelText("From board task"), "a");

    expect(screen.queryByLabelText(/task title/i)).not.toBeInTheDocument();
    expect(screen.getByLabelText("From board task")).toHaveAccessibleDescription(/counting toward "Launch site"/);

    await user.click(screen.getByRole("button", { name: "Start Task" }));
    expect(pullPlannedTaskToDay).toHaveBeenCalledWith("a");
    expect(onSubmit).not.toHaveBeenCalled();
    expect(onStarted).toHaveBeenCalledOnce();
  });

  it("resumes a board task already in progress", async () => {
    const user = userEvent.setup();
    render(<NewTaskForm onSubmit={vi.fn()} defaultOpen />);
    await user.selectOptions(screen.getByLabelText("From board task"), "b");
    await user.click(screen.getByRole("button", { name: "Start Task" }));
    expect(addPlannedTaskToDay).toHaveBeenCalledWith("b");
    expect(pullPlannedTaskToDay).not.toHaveBeenCalled();
  });
});
