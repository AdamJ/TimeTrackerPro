import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import Progress from "@/pages/Progress";
import type { DayRecord, Initiative, PlannedTask, Project, Task } from "@/contexts/TimeTrackingContext";

const HOUR = 60 * 60 * 1000;

const projects: Project[] = [
  { id: "p1", name: "Website", client: "Acme" },
  { id: "p2", name: "App", client: "Acme" },
];

const tracked = (id: string, start: string, hours: number, project: string): Task => ({
  id, title: id, startTime: new Date(start), duration: hours * HOUR, project,
});

const archivedDays: DayRecord[] = [{
  id: "d1",
  date: "Tue Dec 15 2026",
  tasks: [
    tracked("w1", "2026-12-15T10:00:00", 2, "Website"),
    tracked("loose", "2026-12-15T13:00:00", 1, "App"),
  ],
  totalDuration: 3 * HOUR,
  startTime: new Date("2026-12-15T09:00:00"),
  endTime: new Date("2026-12-15T17:00:00"),
}];

const plannedTasks: PlannedTask[] = [
  {
    id: "a", title: "Hero", status: "done", project: "Website", priority: 0, initiativeId: "i1",
    timeEntries: [{ taskId: "w1", duration: 2 * HOUR, date: "2026-12-15" }], timeSpent: 2 * HOUR,
    createdAt: "2026-12-10T12:00:00.000Z", updatedAt: "2026-12-15T12:00:00.000Z",
  },
  {
    id: "b", title: "Footer", status: "blocked", project: "Website", priority: 0, initiativeId: "i1",
    timeEntries: [], timeSpent: 0,
    createdAt: "2026-12-11T12:00:00.000Z", updatedAt: "2026-12-11T12:00:00.000Z",
  },
];

const initiatives: Initiative[] = [{
  id: "i1", projectId: "p1", name: "Launch site", goal: "", status: "in_progress",
  startDate: "2026-12-01", deadlineType: "date", deadlineDate: "2027-03-31",
  createdAt: "2026-12-01T12:00:00.000Z", updatedAt: "2026-12-01T12:00:00.000Z",
}];

let state: Record<string, unknown>;
vi.mock("@/hooks/useTimeTracking", () => ({
  useTimeTracking: () => state,
}));
vi.mock("@/hooks/usePageTitle", () => ({
  usePageTitle: () => ({ setTitle: vi.fn(), setBadge: vi.fn(), setActions: vi.fn() }),
}));
vi.mock("@/hooks/use-mobile", () => ({ useIsMobile: () => false }));

const renderPage = () => render(<Progress />, { wrapper: MemoryRouter });

describe("Progress page", () => {
  beforeEach(() => {
    vi.setSystemTime(new Date(2026, 11, 16, 12, 0));
    state = { projects, initiatives, plannedTasks, archivedDays, tasks: [], loading: false, updatePlannedTask: vi.fn(), addPlannedTask: vi.fn(), categories: [] };
  });
  afterEach(() => {
    // Back to the shared mock date from test-setup.ts.
    vi.setSystemTime(new Date("2024-12-03T10:00:00.000Z"));
  });

  it("summarizes tracked time and the share counted toward initiatives", () => {
    renderPage();
    const summary = screen.getByRole("region", { name: "Summary" });
    expect(within(summary).getByText("3h")).toBeInTheDocument();
    expect(within(summary).getByText("67%")).toBeInTheDocument();
    expect(within(summary).getByText("2h of 3h")).toBeInTheDocument();
  });

  it("lists each initiative with an accessible task progress bar and a risk reason", () => {
    renderPage();
    const bars = screen.getAllByRole("progressbar", { name: "Launch site: 1 of 2 tasks done" });
    expect(bars.length).toBeGreaterThan(0);
    expect(bars[0]).toHaveAttribute("aria-valuenow", "50");
    expect(screen.getAllByText("At risk: Has blocked tasks").length).toBeGreaterThan(0);
    expect(screen.getAllByRole("button", { name: "Launch site" }).length).toBeGreaterThan(0);
  });

  it("opens the initiative's details, with a link to its Planning page", async () => {
    renderPage();
    fireEvent.click(screen.getAllByRole("button", { name: "Launch site" })[0]);
    const dialog = await screen.findByRole("dialog", { name: "Launch site" });
    expect(within(dialog).getByRole("link", { name: "Open Planning" })).toHaveAttribute("href", "/projects/p1/planning");
  });

  it("shows unplanned time grouped by project", () => {
    renderPage();
    const unplanned = screen.getByRole("region", { name: "Unplanned time" });
    expect(within(unplanned).getByRole("cell", { name: "App" })).toBeInTheDocument();
    expect(within(unplanned).getByRole("cell", { name: "1h" })).toBeInTheDocument();
  });

  it("shows an empty state with no initiatives", () => {
    state = { ...state, initiatives: [] };
    renderPage();
    expect(screen.getByText(/no initiatives yet/i)).toBeInTheDocument();
    expect(screen.getByText("0 initiatives")).toBeInTheDocument();
  });
});
