import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent, within } from "@testing-library/react";
import { InitiativeTimeline } from "./InitiativeTimeline";
import type { Initiative, PlannedTask, Project } from "@/contexts/TimeTrackingContext";
import { getInitiativeProgress, getTimelineWindow, type TimelineWindow } from "@/utils/progressUtils";

const TODAY = new Date(2026, 11, 16, 12);
const project: Project = { id: "p1", name: "Website", client: "Acme" };

const make = (overrides: Partial<Initiative>): Initiative => ({
  id: "i1", projectId: "p1", name: "Initiative", goal: "g",
  status: "in_progress", startDate: "2026-12-01", deadlineType: "date", deadlineDate: "2027-01-15",
  createdAt: "2026-10-01T00:00:00.000Z", updatedAt: "2026-10-01T00:00:00.000Z",
  ...overrides
});

const linked = (id: string, status: PlannedTask["status"]): PlannedTask => ({
  id, title: id, status, project: "Website", priority: 0, initiativeId: "i1", timeEntries: [], timeSpent: 0,
  createdAt: "2026-12-01T00:00:00.000Z", updatedAt: "2026-12-01T00:00:00.000Z",
});

const renderTimeline = (
  initiatives: Initiative[],
  { tasks = [], window }: { tasks?: PlannedTask[]; window?: TimelineWindow } = {}
) => {
  vi.setSystemTime(TODAY);
  const onOpen = vi.fn();
  const rows = initiatives.map((i) =>
    getInitiativeProgress(i, tasks, [project], new Map(), { start: null, end: null }, TODAY)
  );
  const { container } = render(
    <InitiativeTimeline
      groups={[{ project, rows }]}
      onOpen={onOpen}
      timelineWindow={window ?? getTimelineWindow("six_months", [], TODAY)}
    />
  );
  const part = (slot: string) => container.querySelector<HTMLElement>(`[data-slot="${slot}"]`);
  return { onOpen, part };
};

describe("InitiativeTimeline", () => {
  it("lists a project's initiatives under its name", () => {
    renderTimeline([make({ id: "a", name: "A" }), make({ id: "b", name: "B", status: "blocked" })]);
    const group = screen.getByRole("region", { name: "Website timeline" });
    expect(within(group).getByRole("heading", { name: "Website" })).toBeInTheDocument();
    expect(within(group).getAllByRole("listitem")).toHaveLength(2);
  });

  it("says in words what the hidden chart shows", () => {
    const { part } = renderTimeline([make({ name: "Launch" })], {
      tasks: [linked("t1", "done"), linked("t2", "blocked")],
    });
    const row = screen.getByRole("listitem");
    expect(row).toHaveTextContent("In progress, 1 of 2 done, Dec 1, 2026 to Jan 15, 2027");
    expect(row).toHaveTextContent("At risk: Has blocked tasks");
    expect(part("timeline-track")).toHaveAttribute("aria-hidden", "true");
    expect(part("timeline-months")).toHaveAttribute("aria-hidden", "true");
  });

  it("fills the bar to the share of tasks done", () => {
    const { part } = renderTimeline([make({})], { tasks: [linked("t1", "done"), linked("t2", "todo")] });
    expect(part("timeline-bar")?.firstElementChild).toHaveStyle({ width: "50%" });
  });

  it("labels a quarter deadline by its quarter", () => {
    const { part } = renderTimeline([
      make({ deadlineType: "quarter", deadlineDate: undefined, deadlineQuarter: 1, deadlineYear: 2027 })
    ]);
    expect(part("timeline-deadline")).toHaveTextContent("Q1 2027");
  });

  it("starts the bar at the start date, or the creation date without one", () => {
    const left = (initiative: Initiative) => {
      const { part } = renderTimeline([initiative]);
      return parseFloat(part("timeline-bar")!.style.left);
    };
    expect(left(make({ startDate: undefined, createdAt: "2026-11-10T12:00:00.000Z" })))
      .toBeLessThan(left(make({ startDate: "2026-12-01" })));
  });

  it("leaves the bar open where it runs past the months shown", () => {
    const { part } = renderTimeline([make({ startDate: "2026-01-01", deadlineDate: "2028-03-01" })]);
    expect(part("timeline-bar")).toHaveAttribute("data-starts-before");
    expect(part("timeline-bar")).toHaveAttribute("data-ends-after");
    expect(part("timeline-deadline")).toHaveAttribute("data-at", "inside");
    expect(part("timeline-deadline")).toHaveTextContent("Mar 1, 2028");
  });

  it("puts the deadline before a short bar near the right edge", () => {
    const { part } = renderTimeline([make({ startDate: "2027-04-10", deadlineDate: "2027-04-25" })]);
    expect(part("timeline-deadline")).toHaveAttribute("data-at", "before");
  });

  it("opens an initiative from its name, a real button", () => {
    const { onOpen } = renderTimeline([make({ id: "a", name: "Clickable" })]);
    fireEvent.click(screen.getByRole("button", { name: "Clickable" }));
    expect(onOpen).toHaveBeenCalledWith("a");
  });

  it("marks today, but not outside the months shown", () => {
    expect(renderTimeline([make({})]).part("timeline-today")).toHaveTextContent("Today");
    const later = renderTimeline([make({})], {
      window: { start: new Date(2030, 10, 1), end: new Date(2031, 1, 28) },
    });
    expect(later.part("timeline-today")).toBeNull();
    expect(screen.getByText("Nov 2030")).toBeInTheDocument();
    expect(screen.getByText("Jan 2031")).toBeInTheDocument();
  });

  it("shows a year for every January even when months are skipped", () => {
    const { part } = renderTimeline([make({})], {
      window: { start: new Date(2025, 10, 1), end: new Date(2027, 11, 31) },
    });
    expect(part("timeline-months")).toHaveTextContent(/2025.*2026.*2027/);
  });
});
