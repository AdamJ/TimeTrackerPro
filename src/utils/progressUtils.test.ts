import { describe, it, expect } from "vitest";
import type { DayRecord, Initiative, PlannedTask, Project, Task } from "@/contexts/TimeTrackingContext";
import {
  buildSessionIndex,
  compareByDeadline,
  daysUntil,
  getLinkedTasks,
  getSuggestedInitiativeTasks,
  resolveTaskInitiative,
  getInitiativeProgress,
  getInitiativeRisk,
  getPlannedTaskSessions,
  getProgressSummary,
  getRangeWindow,
  getTimelineWindow,
  getWeeklyHours,
  isInWindow,
  overlapsTimelineWindow,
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

describe("getLinkedTasks / resolveTaskInitiative", () => {
  it("returns only tasks linked to the initiative", () => {
    const tasks = [
      planned({ id: "a", initiativeId: "i" }),
      planned({ id: "b", initiativeId: "other" }),
      planned({ id: "c" }),
    ];
    expect(getLinkedTasks(initiative({ id: "i" }), tasks).map((t) => t.id)).toEqual(["a"]);
  });

  it("reads a link to a deleted initiative as unlinked", () => {
    const live = initiative({ id: "i" });
    expect(resolveTaskInitiative(planned({ id: "a", initiativeId: "i" }), [live])).toBe(live);
    expect(resolveTaskInitiative(planned({ id: "a", initiativeId: "gone" }), [live])).toBeUndefined();
    expect(resolveTaskInitiative(planned({ id: "a" }), [live])).toBeUndefined();
  });
});

describe("getSuggestedInitiativeTasks", () => {
  const index = buildSessionIndex([
    day("d1", [task("in", "2026-12-10T10:00:00", 2, "Website")]),
    day("d2", [task("out", "2026-11-10T10:00:00", 2, "Website")]),
  ]);

  it("suggests unlinked same-project tasks with a session inside the span", () => {
    const tasks = [
      planned({ id: "a", project: "Website", timeEntries: [{ taskId: "in", duration: 0, date: "2026-12-10" }] }),
      planned({ id: "b", project: "Website", timeEntries: [{ taskId: "out", duration: 0, date: "2026-11-10" }] }),
      planned({ id: "c", project: "App", timeEntries: [{ taskId: "in", duration: 0, date: "2026-12-10" }] }),
    ];
    const result = getSuggestedInitiativeTasks(initiative({ id: "i" }), tasks, projects, index);
    expect(result.map((t) => t.id)).toEqual(["a"]);
  });

  it("uses the creation date for tasks with no tracked time", () => {
    const tasks = [
      planned({ id: "new", project: "Website", createdAt: "2026-12-05T12:00:00.000Z" }),
      planned({ id: "old", project: "Website", createdAt: "2026-10-05T12:00:00.000Z" }),
    ];
    const result = getSuggestedInitiativeTasks(initiative({ id: "i" }), tasks, projects, index);
    expect(result.map((t) => t.id)).toEqual(["new"]);
  });

  it("skips tasks already linked, but not ones linked to a deleted initiative", () => {
    const i = initiative({ id: "i" });
    const tasks = [
      planned({ id: "linked", project: "Website", initiativeId: "i" }),
      planned({ id: "dangling", project: "Website", initiativeId: "gone" }),
    ];
    const result = getSuggestedInitiativeTasks(i, tasks, projects, index, [i]);
    expect(result.map((t) => t.id)).toEqual(["dangling"]);
  });

  it("returns nothing when the project no longer exists", () => {
    const result = getSuggestedInitiativeTasks(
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

  it("is never at risk when cancelled or on hold", () => {
    const blocked = [planned({ id: "a", status: "blocked" })];
    for (const status of ["cancelled", "on_hold"] as const) {
      expect(getInitiativeRisk(initiative({ id: "i", status, deadlineDate: "2026-12-01" }), blocked, today)).toBeNull();
    }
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
      task("other", "2026-12-16T09:00:00", 1, "Website"),
    ]),
    day("d0", [task("early", "2026-11-02T10:00:00", 4, "Website")]),
  ]);
  const tasks = [
    planned({
      id: "a",
      project: "Website",
      status: "done",
      initiativeId: "i",
      timeEntries: [
        { taskId: "w1", duration: 0, date: "2026-12-14" },
        { taskId: "early", duration: 0, date: "2026-11-02" },
      ],
    }),
    planned({ id: "b", project: "Website", initiativeId: "i", timeEntries: [{ taskId: "w2", duration: 0, date: "2026-12-15" }] }),
    planned({ id: "c", project: "Website", initiativeId: "j", timeEntries: [{ taskId: "other", duration: 0, date: "2026-12-16" }] }),
  ];
  const week = getRangeWindow("week", new Date(2026, 11, 16));
  const today = new Date(2026, 11, 16);

  it("rolls up linked tasks, hours in range, and all-time hours", () => {
    const row = getInitiativeProgress(initiative({ id: "i" }), tasks, projects, index, week, today);
    expect(row.tasks.map((t) => t.id)).toEqual(["a", "b"]);
    expect(row.doneCount).toBe(1);
    expect(row.totalCount).toBe(2);
    expect(row.percentDone).toBe(50);
    expect(row.msInRange).toBe(3 * HOUR);
    expect(row.msTotal).toBe(7 * HOUR);
    expect(row.daysRemaining).toBe(15);
    expect(row.project?.name).toBe("Website");
  });

  it("splits tracked time into linked and unplanned by project", () => {
    const rows = [
      getInitiativeProgress(initiative({ id: "i" }), tasks, projects, index, week, today),
      getInitiativeProgress(initiative({ id: "j" }), tasks, projects, index, week, today),
    ];
    const summary = getProgressSummary(rows, index, week);
    expect(summary.trackedMs).toBe(7 * HOUR);
    expect(summary.linkedMs).toBe(4 * HOUR);
    expect(summary.linkedPercent).toBe(57);
    expect(summary.unplannedByProject).toEqual([{ project: "App", ms: 3 * HOUR }]);
    expect(summary.activeInitiatives).toBe(2);
  });

  it("limits totals to a project when filtered", () => {
    const rows = [getInitiativeProgress(initiative({ id: "i" }), tasks, projects, index, week, today)];
    const summary = getProgressSummary(rows, index, week, "Website");
    expect(summary.trackedMs).toBe(4 * HOUR);
    expect(summary.linkedMs).toBe(3 * HOUR);
    expect(summary.unplannedByProject).toEqual([{ project: "Website", ms: 1 * HOUR }]);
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

describe("getTimelineWindow / overlapsTimelineWindow", () => {
  const today = new Date(2026, 11, 20);
  const ymd = (d: Date) => [d.getFullYear(), d.getMonth() + 1, d.getDate()];

  it("covers whole months for each timeframe", () => {
    const six = getTimelineWindow("six_months", [], today);
    expect(ymd(six.start)).toEqual([2026, 11, 1]);
    expect(ymd(six.end)).toEqual([2027, 4, 30]);
    const quarter = getTimelineWindow("quarter", [], today);
    expect(ymd(quarter.start)).toEqual([2026, 10, 1]);
    expect(ymd(quarter.end)).toEqual([2026, 12, 31]);
    const year = getTimelineWindow("year", [], today);
    expect(ymd(year.start)).toEqual([2026, 1, 1]);
    expect(ymd(year.end)).toEqual([2026, 12, 31]);
  });

  it("fits every initiative and today for All dates", () => {
    const all = getTimelineWindow(
      "all",
      [
        initiative({ id: "a", startDate: "2025-03-15", deadlineDate: "2025-06-01" }),
        initiative({ id: "b", startDate: "2026-12-01", deadlineDate: "2027-09-10" }),
      ],
      today
    );
    expect(ymd(all.start)).toEqual([2025, 3, 1]);
    expect(ymd(all.end)).toEqual([2027, 9, 30]);
  });

  it("keeps initiatives whose span touches the window", () => {
    const quarter = getTimelineWindow("quarter", [], today);
    expect(overlapsTimelineWindow(initiative({ id: "a", startDate: "2026-09-01", deadlineDate: "2026-10-02" }), quarter)).toBe(true);
    expect(overlapsTimelineWindow(initiative({ id: "b", startDate: "2027-01-05", deadlineDate: "2027-03-01" }), quarter)).toBe(false);
    expect(overlapsTimelineWindow(initiative({ id: "c", startDate: "2026-01-01", deadlineDate: "2026-09-30" }), quarter)).toBe(false);
  });
});

describe("getWeeklyHours", () => {
  it("totals linked sessions per Sunday-start week, newest first, skipping empty weeks", () => {
    const index = buildSessionIndex([
      day("d1", [task("s1", "2026-12-14T10:00:00", 2), task("s2", "2026-12-19T10:00:00", 1)]),
      day("d2", [task("s3", "2026-12-21T10:00:00", 3)]),
      day("d3", [task("s4", "2026-11-02T10:00:00", 0)]),
    ]);
    const tasks = [
      planned({ id: "a", timeEntries: [{ taskId: "s1", duration: 0, date: "2026-12-14" }, { taskId: "s3", duration: 0, date: "2026-12-21" }] }),
      planned({ id: "b", timeEntries: [{ taskId: "s2", duration: 0, date: "2026-12-19" }, { taskId: "s4", duration: 0, date: "2026-11-02" }] }),
    ];
    const weeks = getWeeklyHours(tasks, index);
    expect(weeks.map((w) => [w.weekStart.getMonth() + 1, w.weekStart.getDate(), w.ms / HOUR])).toEqual([
      [12, 20, 3],
      [12, 13, 3],
    ]);
  });
});
});
