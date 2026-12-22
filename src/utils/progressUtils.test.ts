import { describe, it, expect } from "vitest";
import type { DayRecord, Initiative, PlannedTask, Project, Task } from "@/contexts/TimeTrackingContext";
import {
  buildSessionIndex,
  compareByDeadline,
  daysUntil,
  getEstimatedInitiativeTasks,
  getInitiativeProgress,
  getInitiativeRisk,
  getPlannedTaskSessions,
  getProgressSummary,
  getRangeWindow,
  isInWindow,
} from "@/utils/progressUtils";

const HOUR = 60 * 60 * 1000;

const projects: Project[] = [
  { id: "p1", name: "Website", client: "Acme" },
  { id: "p2", name: "App", client: "Acme" },
];

function task(id: string, start: string, hours: number, project?: string): Task {
  return { id, title: id, startTime: new Date(start), duration: hours * HOUR, project };
}

function day(id: string, tasks: Task[]): DayRecord {
  return {
    id,
    date: tasks[0].startTime.toDateString(),
    tasks,
    totalDuration: tasks.reduce((s, t) => s + (t.duration ?? 0), 0),
    startTime: tasks[0].startTime,
    endTime: tasks[0].startTime,
  };
}

function planned(overrides: Partial<PlannedTask> & { id: string }): PlannedTask {
  return {
    title: overrides.id,
    status: "todo",
    priority: 0,
    timeEntries: [],
    timeSpent: 0,
    createdAt: "2026-12-01T12:00:00.000Z",
    updatedAt: "2026-12-01T12:00:00.000Z",
    ...overrides,
  };
}

function initiative(overrides: Partial<Initiative> & { id: string }): Initiative {
  return {
    projectId: "p1",
    name: overrides.id,
    goal: "",
    status: "in_progress",
    startDate: "2026-12-01",
    deadlineType: "date",
    deadlineDate: "2026-12-31",
    createdAt: "2026-11-01T12:00:00.000Z",
    updatedAt: "2026-11-01T12:00:00.000Z",
    ...overrides,
  };
}

describe("buildSessionIndex / getPlannedTaskSessions", () => {
  it("prefers the archived duration over a drifted stored entry", () => {
    const index = buildSessionIndex([day("d1", [task("t1", "2026-12-10T14:00:00", 3, "Website")])]);
    const p = planned({
      id: "a",
      project: "Website",
      timeEntries: [{ taskId: "t1", duration: 1 * HOUR, date: "2026-12-10" }],
    });
    const [session] = getPlannedTaskSessions(p, index);
    expect(session.duration).toBe(3 * HOUR);
  });

  it("falls back to the stored entry when the timed task is missing", () => {
    const index = buildSessionIndex([]);
    const p = planned({
      id: "a",
      timeEntries: [{ taskId: "gone", duration: 2 * HOUR, date: "2026-12-10" }],
    });
    const [session] = getPlannedTaskSessions(p, index);
    expect(session.duration).toBe(2 * HOUR);
    expect(session.start.getDate()).toBe(10);
  });

  it("includes open-day tasks and floors negative durations", () => {
    const index = buildSessionIndex([], [{ ...task("t2", "2026-12-11T09:00:00", 1), duration: -5 }]);
    expect(index.get("t2")?.duration).toBe(0);
  });
});

describe("getRangeWindow", () => {
  const today = new Date(2026, 11, 16); // Wed Dec 16 2026

  it("starts the week on Sunday", () => {
    const { start, end } = getRangeWindow("week", today);
    expect(start?.getDate()).toBe(13);
    expect(end?.getDate()).toBe(19);
  });

  it("covers the calendar quarter", () => {
    const { start, end } = getRangeWindow("quarter", today);
    expect(start?.getMonth()).toBe(9);
    expect(end?.getMonth()).toBe(11);
    expect(end?.getDate()).toBe(31);
  });

  it("is open-ended for all time", () => {
    const window = getRangeWindow("all", today);
    expect(isInWindow(new Date(2000, 0, 1), window)).toBe(true);
  });
});

describe("getEstimatedInitiativeTasks", () => {
  const index = buildSessionIndex([
    day("d1", [task("in", "2026-12-10T10:00:00", 2, "Website")]),
    day("d2", [task("out", "2026-11-10T10:00:00", 2, "Website")]),
  ]);

  it("matches same-project tasks with a session inside the span", () => {
    const tasks = [
      planned({ id: "a", project: "Website", timeEntries: [{ taskId: "in", duration: 0, date: "2026-12-10" }] }),
      planned({ id: "b", project: "Website", timeEntries: [{ taskId: "out", duration: 0, date: "2026-11-10" }] }),
      planned({ id: "c", project: "App", timeEntries: [{ taskId: "in", duration: 0, date: "2026-12-10" }] }),
    ];
    const result = getEstimatedInitiativeTasks(initiative({ id: "i" }), tasks, projects, index);
    expect(result.map((t) => t.id)).toEqual(["a"]);
  });

  it("uses the creation date for tasks with no tracked time", () => {
    const tasks = [
      planned({ id: "new", project: "Website", createdAt: "2026-12-05T12:00:00.000Z" }),
      planned({ id: "old", project: "Website", createdAt: "2026-10-05T12:00:00.000Z" }),
    ];
    const result = getEstimatedInitiativeTasks(initiative({ id: "i" }), tasks, projects, index);
    expect(result.map((t) => t.id)).toEqual(["new"]);
  });

  it("returns nothing when the project no longer exists", () => {
    const result = getEstimatedInitiativeTasks(
      initiative({ id: "i", projectId: "missing" }),
      [planned({ id: "a", project: "Website" })],
      projects,
      index
    );
    expect(result).toEqual([]);
  });
});

describe("getInitiativeRisk", () => {
  const today = new Date(2026, 11, 20);

  it("is never at risk once done", () => {
    expect(getInitiativeRisk(initiative({ id: "i", status: "done", deadlineDate: "2026-12-01" }), [], today)).toBeNull();
  });

  it("flags a passed deadline first", () => {
    const tasks = [planned({ id: "a", status: "blocked" })];
    expect(getInitiativeRisk(initiative({ id: "i", deadlineDate: "2026-12-19" }), tasks, today)).toBe("overdue");
  });

  it("flags blocked tasks", () => {
    const tasks = [planned({ id: "a", status: "blocked" })];
    expect(getInitiativeRisk(initiative({ id: "i", deadlineDate: "2027-06-01" }), tasks, today)).toBe("blocked");
  });

  it("flags a near deadline with under half done", () => {
    const tasks = [planned({ id: "a", status: "done" }), planned({ id: "b" }), planned({ id: "c" })];
    expect(getInitiativeRisk(initiative({ id: "i", deadlineDate: "2027-01-02" }), tasks, today)).toBe("behind");
  });

  it("is fine at half done or with a far deadline", () => {
    const half = [planned({ id: "a", status: "done" }), planned({ id: "b" })];
    expect(getInitiativeRisk(initiative({ id: "i", deadlineDate: "2027-01-02" }), half, today)).toBeNull();
    const behind = [planned({ id: "a" })];
    expect(getInitiativeRisk(initiative({ id: "i", deadlineDate: "2027-06-01" }), behind, today)).toBeNull();
  });

  it("treats a quarter deadline as the quarter's end", () => {
    const i = initiative({ id: "i", deadlineType: "quarter", deadlineDate: undefined, deadlineQuarter: 3, deadlineYear: 2026 });
    expect(getInitiativeRisk(i, [], today)).toBe("overdue");
  });
});

describe("daysUntil", () => {
  it("counts local calendar days", () => {
    expect(daysUntil(new Date(2026, 11, 20, 23, 0), new Date(2026, 11, 20, 1, 0))).toBe(0);
    expect(daysUntil(new Date(2026, 11, 22), new Date(2026, 11, 20, 18, 0))).toBe(2);
    expect(daysUntil(new Date(2026, 11, 18), new Date(2026, 11, 20))).toBe(-2);
  });
});

describe("getInitiativeProgress / getProgressSummary", () => {
  const index = buildSessionIndex([
    day("d1", [
      task("w1", "2026-12-14T10:00:00", 2, "Website"),
      task("w2", "2026-12-15T10:00:00", 1, "Website"),
      task("loose", "2026-12-15T13:00:00", 3, "App"),
    ]),
    day("d0", [task("early", "2026-12-02T10:00:00", 4, "Website")]),
  ]);
  const tasks = [
    planned({
      id: "a",
      project: "Website",
      status: "done",
      timeEntries: [
        { taskId: "w1", duration: 0, date: "2026-12-14" },
        { taskId: "early", duration: 0, date: "2026-12-02" },
      ],
    }),
    planned({ id: "b", project: "Website", timeEntries: [{ taskId: "w2", duration: 0, date: "2026-12-15" }] }),
  ];
  const week = getRangeWindow("week", new Date(2026, 11, 16));
  const today = new Date(2026, 11, 16);

  it("rolls up counts and hours in range and in the span", () => {
    const row = getInitiativeProgress(initiative({ id: "i" }), tasks, projects, index, week, today);
    expect(row.doneCount).toBe(1);
    expect(row.totalCount).toBe(2);
    expect(row.percentDone).toBe(50);
    expect(row.msInRange).toBe(3 * HOUR);
    expect(row.msInSpan).toBe(7 * HOUR);
    expect(row.daysRemaining).toBe(15);
    expect(row.project?.name).toBe("Website");
  });

  it("counts linked time once and groups unplanned time by project", () => {
    const rows = [
      getInitiativeProgress(initiative({ id: "i" }), tasks, projects, index, week, today),
      getInitiativeProgress(initiative({ id: "j" }), tasks, projects, index, week, today),
    ];
    const summary = getProgressSummary(rows, index, week);
    expect(summary.trackedMs).toBe(6 * HOUR);
    expect(summary.linkedMs).toBe(3 * HOUR);
    expect(summary.linkedPercent).toBe(50);
    expect(summary.unplannedByProject).toEqual([{ project: "App", ms: 3 * HOUR }]);
    expect(summary.activeInitiatives).toBe(2);
  });

  it("limits totals to a project when filtered", () => {
    const rows = [getInitiativeProgress(initiative({ id: "i" }), tasks, projects, index, week, today)];
    const summary = getProgressSummary(rows, index, week, "Website");
    expect(summary.trackedMs).toBe(3 * HOUR);
    expect(summary.linkedPercent).toBe(100);
    expect(summary.unplannedByProject).toEqual([]);
  });
});

describe("compareByDeadline", () => {
  it("sorts by deadline with undated initiatives last", () => {
    const index = buildSessionIndex([]);
    const range = getRangeWindow("all");
    const rows = [
      initiative({ id: "late", deadlineDate: "2027-02-01" }),
      initiative({ id: "none", deadlineDate: undefined }),
      initiative({ id: "soon", deadlineDate: "2027-01-01" }),
    ].map((i) => getInitiativeProgress(i, [], projects, index, range));
    expect(rows.sort(compareByDeadline).map((r) => r.initiative.id)).toEqual(["soon", "late", "none"]);
  });
});
