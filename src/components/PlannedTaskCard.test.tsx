import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { PlannedTaskCard } from "@/components/PlannedTaskCard";
import type { PlannedTask, Task } from "@/contexts/TimeTrackingContext";

const pullPlannedTaskToDay = vi.fn();
const addPlannedTaskToDay = vi.fn();
const startDayAndPullPlannedTask = vi.fn();
let tasks: Task[] = [];
let categories: { id: string; name: string; color: string }[] = [];
let initiatives: { id: string; name: string; projectId: string }[] = [];

vi.mock("@/hooks/useTimeTracking", () => ({
  useTimeTracking: () => ({
    categories,
    initiatives,
    tasks,
    deletePlannedTask: vi.fn(),
    restoreDeletedPlannedTask: vi.fn(),
    movePlannedTask: vi.fn(),
    pullPlannedTaskToDay,
    addPlannedTaskToDay,
    startDayAndPullPlannedTask,
  }),
}));
vi.mock("@/hooks/useLongPress", () => ({ useLongPress: () => ({}) }));
vi.mock("@/hooks/useUndoableDelete", () => ({
  useUndoableDelete: () => ({ confirmDelete: vi.fn() }),
}));
vi.mock("@/components/PlannedTaskDialog", () => ({ PlannedTaskDialog: () => null }));

const makeTask = (overrides: Partial<PlannedTask>): PlannedTask => ({
  id: "t1",
  title: "Write spec",
  status: "todo",
  priority: 0,
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
  timeEntries: [],
  timeSpent: 0,
  ...overrides,
}) as PlannedTask;

const renderCard = (task: PlannedTask, isDayStarted: boolean, isDayStale = false) =>
  render(<PlannedTaskCard task={task} isDayStarted={isDayStarted} isDayStale={isDayStale} />);

describe("PlannedTaskCard quick action", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    tasks = [];
    categories = [];
  });

  it("starts the day and pulls a to-do task when no day is running", () => {
    renderCard(makeTask({}), false);
    fireEvent.click(screen.getByRole("button", { name: "Start Write spec" }));
    expect(startDayAndPullPlannedTask).toHaveBeenCalledWith("t1");
  });

  it("starts the day and resumes an in-progress task when no day is running", () => {
    renderCard(makeTask({ status: "in_progress" }), false);
    fireEvent.click(screen.getByRole("button", { name: "Resume Write spec" }));
    expect(startDayAndPullPlannedTask).toHaveBeenCalledWith("t1");
  });

  it("pulls a to-do task into a running day", () => {
    renderCard(makeTask({}), true);
    fireEvent.click(screen.getByRole("button", { name: "Start Write spec" }));
    expect(pullPlannedTaskToDay).toHaveBeenCalledWith("t1");
  });

  it("resumes an in-progress task in a running day", () => {
    renderCard(makeTask({ status: "in_progress" }), true);
    fireEvent.click(screen.getByRole("button", { name: "Resume Write spec" }));
    expect(addPlannedTaskToDay).toHaveBeenCalledWith("t1");
  });

  it("hides the action for done tasks, stale days, and ended-but-unposted days", () => {
    const { unmount } = renderCard(makeTask({ status: "done" }), true);
    expect(screen.queryByRole("button", { name: /^(Start|Resume) / })).toBeNull();
    unmount();

    const stale = renderCard(makeTask({}), true, true);
    expect(screen.queryByRole("button", { name: /^(Start|Resume) / })).toBeNull();
    stale.unmount();

    tasks = [{ id: "x" } as Task];
    renderCard(makeTask({}), false);
    expect(screen.queryByRole("button", { name: /^(Start|Resume) / })).toBeNull();
  });
});

describe("PlannedTaskCard category badge", () => {
  beforeEach(() => {
    tasks = [];
  });

  it("picks readable text for light and dark category colors", () => {
    categories = [
      { id: "light", name: "Light", color: "#facc15" },
      { id: "dark", name: "Dark", color: "#1e40af" },
    ];
    const { unmount } = renderCard(makeTask({ category: "light" }), false);
    expect(screen.getByText("Light").closest("[style]")).toHaveStyle({ color: "#000" });
    unmount();
    renderCard(makeTask({ category: "dark" }), false);
    expect(screen.getByText("Dark").closest("[style]")).toHaveStyle({ color: "#fff" });
  });
});

describe("PlannedTaskCard initiative badge", () => {
  beforeEach(() => {
    tasks = [];
    categories = [];
    initiatives = [{ id: "i1", name: "Launch site", projectId: "p1" }];
  });

  it("names the linked initiative, including for screen readers", () => {
    renderCard(makeTask({ initiativeId: "i1" }), false);
    expect(screen.getByTitle("Initiative: Launch site")).toHaveTextContent("Initiative: Launch site");
  });

  it("shows nothing for an unlinked task or a link to a deleted initiative", () => {
    const { unmount } = renderCard(makeTask({}), false);
    expect(screen.queryByText("Launch site")).not.toBeInTheDocument();
    unmount();
    renderCard(makeTask({ initiativeId: "gone" }), false);
    expect(screen.queryByTitle(/^Initiative:/)).not.toBeInTheDocument();
  });
});

describe("PlannedTaskCard hidden badges", () => {
  beforeEach(() => {
    tasks = [];
    categories = [{ id: "design", name: "Design", color: "#1e40af" }];
    initiatives = [{ id: "i1", name: "Launch site", projectId: "p1" }];
  });

  const task = makeTask({
    category: "design",
    project: "Acme",
    client: "Acme Co",
    initiativeId: "i1",
    timeSpent: 3_600_000,
  });
  const badgeTexts = ["Design", "Acme", "Launch site", "Acme Co", "1h"];
  const shownBadges = () => badgeTexts.filter((text) => screen.queryByText(text));

  it("shows every badge unless told otherwise", () => {
    renderCard(task, false);
    expect(shownBadges()).toEqual(badgeTexts);
  });

  it("leaves off only the hidden badges", () => {
    render(
      <PlannedTaskCard task={task} isDayStarted={false} isDayStale={false} hiddenBadges={["project", "client"]} />,
    );
    expect(shownBadges()).toEqual(["Design", "Launch site", "1h"]);
  });

  it("keeps the title and Start button when every badge is hidden", () => {
    render(
      <PlannedTaskCard
        task={task}
        isDayStarted={false}
        isDayStale={false}
        hiddenBadges={["category", "project", "initiative", "client", "time"]}
      />,
    );
    expect(shownBadges()).toEqual([]);
    expect(screen.getByRole("button", { name: "Write spec" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Start Write spec" })).toBeInTheDocument();
  });
});
