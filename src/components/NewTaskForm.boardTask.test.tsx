import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { NewTaskForm } from "@/components/NewTaskForm";
import type { Initiative, PlannedTask, Task } from "@/contexts/TimeTrackingContext";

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
const tasks: Task[] = [];
let currentTask: Task | null = null;

vi.mock("@/hooks/useTimeTracking", () => ({
  useTimeTracking: () => ({
    projects, categories, plannedTasks, initiatives, pullPlannedTaskToDay, addPlannedTaskToDay,
    tasks, currentTask,
  }),
}));
vi.mock("@/hooks/use-mobile", () => ({ useIsMobile: () => isMobile }));

describe("NewTaskForm from a board task", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    isMobile = true;
    plannedTasks = allPlannedTasks;
    currentTask = null;
  });

  const openBoard = async (user: ReturnType<typeof userEvent.setup>) =>
    user.click(screen.getByRole("radio", { name: "From your board" }));

  it("opens on phones with focus on the dialog, so the keyboard does not hide the switch", async () => {
    const user = userEvent.setup();
    render(<NewTaskForm onSubmit={vi.fn()} defaultOpen />);
    expect(screen.getByRole("dialog")).toHaveFocus();

    // Changing your mind about a board task does not open the keyboard either.
    await openBoard(user);
    await user.click(screen.getByRole("radio", { name: "New task" }));
    expect(screen.getByLabelText(/task title/i)).not.toHaveFocus();
  });

  it("still focuses the title on phones when there is no board task to pick", () => {
    plannedTasks = [];
    render(<NewTaskForm onSubmit={vi.fn()} defaultOpen />);
    expect(screen.getByLabelText(/task title/i)).toHaveFocus();
    expect(screen.queryByRole("radio")).not.toBeInTheDocument();
  });

  it("focuses the title on wider screens, but switching keeps focus on the switch and shows no error", async () => {
    isMobile = false;
    const user = userEvent.setup();
    render(<NewTaskForm onSubmit={vi.fn()} defaultOpen />);
    expect(screen.getByLabelText(/task title/i)).toHaveFocus();

    await openBoard(user);
    await user.click(screen.getByRole("radio", { name: "New task" }));
    expect(screen.getByRole("radio", { name: "New task" })).toHaveFocus();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("keeps what was typed when switching to the board and back", async () => {
    const user = userEvent.setup();
    render(<NewTaskForm onSubmit={vi.fn()} defaultOpen />);
    await user.type(screen.getByLabelText(/task title/i), "Draft");
    await openBoard(user);
    await user.click(screen.getByRole("radio", { name: "New task" }));
    expect(screen.getByLabelText(/task title/i)).toHaveValue("Draft");
  });

  it("lists open board tasks, in progress first and preselected, and defaults to a new task", async () => {
    const user = userEvent.setup();
    render(<NewTaskForm onSubmit={vi.fn()} defaultOpen />);
    expect(screen.getByRole("radio", { name: "New task" })).toBeChecked();

    await openBoard(user);
    const options = within(screen.getByRole("radiogroup", { name: "Open tasks" })).getAllByRole("radio");
    expect(options.map((o) => o.textContent)).toEqual(["Build heroIn progress", "Write copyWebsite"]);
    expect(options[0]).toBeChecked();
    expect(screen.queryByLabelText(/task title/i)).not.toBeInTheDocument();
  });

  it("names the task whose timer stops, and leaves its board task out of the list", async () => {
    currentTask = { id: "t1", title: "Hero sketches", startTime: new Date("2026-12-24T09:00:00") };
    plannedTasks = allPlannedTasks.map((t) =>
      t.id === "b" ? { ...t, timeEntries: [{ taskId: "t1", duration: 0, date: "2026-12-24" }] } : t
    );
    const user = userEvent.setup();
    render(<NewTaskForm onSubmit={vi.fn()} defaultOpen />);
    expect(screen.getByRole("dialog")).toHaveAccessibleDescription("This stops the timer on Hero sketches.");

    await openBoard(user);
    expect(screen.queryByRole("radio", { name: /build hero/i })).not.toBeInTheDocument();
    expect(screen.getByRole("radio", { name: /write copy/i })).toBeChecked();
  });

  it("starts a to-do board task, naming its initiative, without creating a new task", async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();
    const onStarted = vi.fn();
    render(<NewTaskForm onSubmit={onSubmit} onPlannedTaskStarted={onStarted} defaultOpen />);
    await openBoard(user);
    await user.click(screen.getByRole("radio", { name: /write copy/i }));
    expect(screen.getByRole("radiogroup", { name: "Open tasks" }))
      .toHaveAccessibleDescription("Counts toward the initiative Launch site.");

    await user.click(screen.getByRole("button", { name: "Start task" }));
    expect(pullPlannedTaskToDay).toHaveBeenCalledWith("a");
    expect(onSubmit).not.toHaveBeenCalled();
    expect(onStarted).toHaveBeenCalledOnce();
  });

  it("resumes a board task already in progress", async () => {
    const user = userEvent.setup();
    render(<NewTaskForm onSubmit={vi.fn()} defaultOpen />);
    await openBoard(user);
    await user.click(screen.getByRole("button", { name: "Start task" }));
    expect(addPlannedTaskToDay).toHaveBeenCalledWith("b");
    expect(pullPlannedTaskToDay).not.toHaveBeenCalled();
  });
});
