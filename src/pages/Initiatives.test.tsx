import React from "react";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import Initiatives from "@/pages/Initiatives";
import { PlanningRedirect } from "@/components/PlanningRedirect";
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
// The header actions render in the sidebar layout, so capture them to click.
let headerActions: React.ReactNode = null;
vi.mock("@/hooks/usePageTitle", () => ({
  usePageTitle: () => ({
    setTitle: vi.fn(),
    setBadge: vi.fn(),
    setDescription: vi.fn(),
    setActions: (actions: React.ReactNode) => {
      headerActions = actions;
    },
  }),
}));
vi.mock("@/hooks/use-mobile", () => ({ useIsMobile: () => false }));

const LocationProbe = () => {
  const location = useLocation();
  return <output data-testid="location">{location.pathname + location.search}</output>;
};

const renderPage = (path = "/initiatives") =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <Initiatives />
      <LocationProbe />
    </MemoryRouter>
  );

describe("Initiatives page", () => {
  beforeEach(() => {
    vi.setSystemTime(new Date(2026, 11, 16, 12, 0));
    headerActions = null;
    state = {
      projects, initiatives, plannedTasks, archivedDays, tasks: [], loading: false, categories: [],
      updatePlannedTask: vi.fn(), addPlannedTask: vi.fn(),
      addInitiative: vi.fn(), updateInitiative: vi.fn(), deleteInitiative: vi.fn(), restoreDeletedInitiative: vi.fn(),
    };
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

  it("says when the range reaches past the loaded days", () => {
    state = { ...state, archiveSince: new Date(2026, 11, 2), loadFullArchive: vi.fn() };
    renderPage();
    expect(screen.getByText("Counts the last 14 days.")).toBeInTheDocument();
  });

  it("lists each initiative with its progress and risk in words", () => {
    const { container } = renderPage();
    const row = within(screen.getByRole("list", { name: "Initiatives" })).getByRole("listitem");
    expect(within(row).getByRole("heading", { name: "Launch site" })).toBeInTheDocument();
    expect(row).toHaveTextContent("Website, in progress");
    expect(row).toHaveTextContent("1 of 2 tasks done, 1 blocked");
    expect(row).toHaveTextContent("At risk: has blocked tasks");
    expect(row).toHaveTextContent("Deadline: Mar 31, 2027, 105 days left");
    expect(row).toHaveTextContent("Tracked this month: 2h, 2h total");
    // The trail repeats the counts, so screen readers skip it.
    expect(container.querySelector('[data-slot="initiative-trail"]')).toHaveAttribute("aria-hidden", "true");
  });

  it("says so instead of drawing a trail when no tasks are linked", () => {
    state = { ...state, plannedTasks: [] };
    const { container } = renderPage();
    expect(screen.getByText("No tasks linked yet")).toBeInTheDocument();
    expect(container.querySelector('[data-slot="initiative-trail"]')).toBeNull();
  });

  it("opens the initiative's details and edits it from there", async () => {
    renderPage();
    fireEvent.click(screen.getAllByRole("button", { name: "Launch site" })[0]);
    const dialog = await screen.findByRole("dialog", { name: "Launch site" });
    fireEvent.click(within(dialog).getByRole("button", { name: "Edit initiative" }));
    const form = await screen.findByRole("dialog", { name: "Edit initiative" });
    expect(within(form).getByLabelText(/Initiative name/)).toHaveValue("Launch site");
    expect(within(form).getByRole("combobox", { name: /^Project/ })).toBeDisabled();
  });

  it("adds an initiative from the header, preset to the filtered project", async () => {
    renderPage("/initiatives?project=p1");
    render(<>{headerActions}</>);
    fireEvent.click(screen.getByRole("button", { name: "New initiative" }));
    const form = await screen.findByRole("dialog", { name: "New initiative" });
    expect(within(form).getByRole("combobox", { name: /^Project/ })).toHaveTextContent("Website");
    fireEvent.change(within(form).getByLabelText(/Initiative name/), { target: { value: "Beta" } });
    fireEvent.click(within(form).getByRole("button", { name: "Add initiative" }));
    await vi.waitFor(() =>
      expect(state.addInitiative).toHaveBeenCalledWith(expect.objectContaining({ projectId: "p1", name: "Beta" }))
    );
  });

  it("requires a project when adding with no project filter", async () => {
    state = { ...state, initiatives: [] };
    renderPage();
    fireEvent.click(screen.getByRole("button", { name: "New initiative" }));
    const form = await screen.findByRole("dialog", { name: "New initiative" });
    fireEvent.change(within(form).getByLabelText(/Initiative name/), { target: { value: "Beta" } });
    fireEvent.click(within(form).getByRole("button", { name: "Add initiative" }));
    expect(await within(form).findByText("Choose a project.")).toBeInTheDocument();
    expect(state.addInitiative).not.toHaveBeenCalled();
  });

  it("filters by the project in the URL", () => {
    renderPage("/initiatives?project=p2");
    expect(screen.getByText("0 initiatives")).toBeInTheDocument();
  });

  it("switches to a timeline grouped by project and keeps the view in the URL", () => {
    renderPage();
    const timelineButton = screen.getByRole("button", { name: "Timeline" });
    expect(timelineButton).toHaveAttribute("aria-pressed", "false");
    fireEvent.click(timelineButton);
    expect(timelineButton).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByTestId("location")).toHaveTextContent("/initiatives?view=timeline");
    const group = screen.getByRole("region", { name: "Website timeline" });
    expect(within(group).getByRole("heading", { name: "Website" })).toBeInTheDocument();
    expect(within(group).getByRole("button", { name: "Launch site" })).toBeInTheDocument();
    expect(screen.queryByRole("region", { name: "App timeline" })).not.toBeInTheDocument();
  });

  it("redirects the old Planning address to that project's timeline", () => {
    render(
      <MemoryRouter initialEntries={["/projects/p1/planning"]}>
        <Routes>
          <Route path="/projects/:id/planning" element={<PlanningRedirect />} />
          <Route path="/initiatives" element={<LocationProbe />} />
        </Routes>
      </MemoryRouter>
    );
    expect(screen.getByTestId("location")).toHaveTextContent("/initiatives?view=timeline&project=p1");
  });

  it("shows unplanned time grouped by project", () => {
    renderPage();
    const unplanned = screen.getByRole("region", { name: "Unplanned time" });
    expect(unplanned).toHaveTextContent("1h tracked this month doesn't count toward an initiative.");
    expect(within(unplanned).getByRole("listitem")).toHaveTextContent("App 1h");
  });

  it("tells apart no unplanned time and no time at all", () => {
    state = { ...state, archivedDays: [{ ...archivedDays[0], tasks: [archivedDays[0].tasks[0]] }] };
    renderPage();
    expect(screen.getByText("Everything tracked this month counts toward an initiative.")).toBeInTheDocument();
    cleanup();
    state = { ...state, archivedDays: [] };
    renderPage();
    expect(screen.getByText("No time tracked this month.")).toBeInTheDocument();
  });

  it("shows an empty state with no initiatives", () => {
    state = { ...state, initiatives: [] };
    renderPage();
    expect(screen.getByText(/no initiatives yet/i)).toBeInTheDocument();
    expect(screen.getByText("0 initiatives")).toBeInTheDocument();
  });

  it("filters the timeline by timeframe and offers to show every date", () => {
    renderPage("/initiatives?view=timeline&timeframe=quarter");
    // Launch site starts Dec 1, so it falls in this quarter (mocked today is Dec 16, 2026).
    expect(screen.getByLabelText("Timeline timeframe")).toBeInTheDocument();
    expect(screen.getByRole("region", { name: "Website timeline" })).toBeInTheDocument();
    cleanup();

    state = {
      ...state,
      initiatives: [{ ...initiatives[0], startDate: "2027-05-01", deadlineDate: "2027-08-31" }],
    };
    renderPage("/initiatives?view=timeline&timeframe=quarter");
    expect(screen.queryByRole("region", { name: "Website timeline" })).not.toBeInTheDocument();
    expect(screen.getByText(/1 initiative falls outside this quarter/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Show all dates" }));
    expect(screen.getByTestId("location")).toHaveTextContent("timeframe=all");
    expect(screen.getByRole("region", { name: "Website timeline" })).toBeInTheDocument();
  });

  it("hides the timeframe control in the list view", () => {
    renderPage();
    expect(screen.queryByLabelText("Timeline timeframe")).not.toBeInTheDocument();
  });
});
