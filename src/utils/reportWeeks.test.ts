import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { type ArchivedDay, groupByCalendarWeek, type Task } from "@/utils/reportUtils";
import {
  formatWeekName,
  getNeighborWeeks,
  getProjectWork,
  getRangeWeek,
  getRelativeWeekName,
  getReportKey,
  getRidgeStops,
  getWorkDuration,
  hasLeftOutTime,
  splitReportHours,
} from "@/utils/reportWeeks";

const HOUR = 3_600_000;
const makeDay = (month: number, date: number, tasks: Array<Partial<Task> & { hours: number }>): ArchivedDay => ({
  id: `${month}-${date}`,
  date: new Date(2026, month - 1, date).toDateString(),
  startTime: "",
  endTime: "",
  totalDuration: tasks.reduce((sum, task) => sum + task.hours * HOUR, 0),
  tasks: tasks.map(({ hours, ...task }, i) => ({
    id: `${month}-${date}-${i}`,
    title: "Wireframes",
    startTime: "",
    endTime: "",
    duration: hours * HOUR,
    project: "Storefront",
    ...task,
  })),
});
const now = new Date(2026, 11, 24);

// Custom dates only came out a day early west of UTC.
beforeAll(() => {
  vi.stubEnv("TZ", "America/New_York");
});
afterAll(() => {
  vi.unstubAllEnvs();
});

describe("getNeighborWeeks", () => {
  const days = [makeDay(12, 22, [{ hours: 7 }]), makeDay(12, 15, [{ hours: 8 }]), makeDay(12, 1, [{ hours: 3 }])];
  const [thisWeek, lastWeek, older] = groupByCalendarWeek(days);

  it("goes from last week to the one before it, not to the week already shown", () => {
    expect(getNeighborWeeks([thisWeek, lastWeek, older], lastWeek)).toEqual({ previous: older, next: thisWeek });
  });

  it("has nothing past either end", () => {
    expect(getNeighborWeeks([thisWeek, lastWeek, older], thisWeek).next).toBeUndefined();
    expect(getNeighborWeeks([thisWeek, lastWeek, older], older).previous).toBeUndefined();
  });

  it("finds the nearest weeks around custom dates", () => {
    const range = getRangeWeek(days, "2026-12-07", "2026-12-08");
    expect(getNeighborWeeks([thisWeek, lastWeek, older], range)).toEqual({ previous: older, next: lastWeek });
  });
});

describe("getRangeWeek", () => {
  it("covers the dates that were picked, both included, in the local time zone", () => {
    expect(new Date(2026, 0, 1).getTimezoneOffset()).toBe(300);
    const days = [9, 10, 11, 12].map((date) => makeDay(12, date, [{ hours: 1 }]));
    const range = getRangeWeek(days, "2026-12-10", "2026-12-11");
    expect(range.days.map((day) => day.id)).toEqual(["12-10", "12-11"]);
    expect(range.weekStart.getDate()).toBe(10);
    expect(range.weekEnd.getDate()).toBe(11);
  });
});

describe("getReportKey", () => {
  it("keeps the keys that calendar weeks already have", () => {
    const [week] = groupByCalendarWeek([makeDay(12, 15, [{ hours: 1 }])]);
    expect(getReportKey(week)).toBe("2026-12-13");
    expect(getReportKey(week, "Storefront")).toBe("2026-12-13_Storefront");
    expect(getReportKey(getRangeWeek([], "2026-12-13", "2026-12-19"))).toBe("2026-12-13");
  });

  it("names both ends of custom dates", () => {
    expect(getReportKey(getRangeWeek([], "2026-12-13", "2026-12-31"))).toBe("2026-12-13_to_2026-12-31");
  });
});

describe("week names", () => {
  it.each([
    ["2026-12-13", "2026-12-19", "Dec 13 to 19"],
    ["2026-11-29", "2026-12-05", "Nov 29 to Dec 5"],
    ["2025-12-28", "2026-01-03", "Dec 28, 2025 to Jan 3, 2026"],
    ["2025-03-02", "2025-03-08", "Mar 2 to 8, 2025"],
    ["2026-12-15", "2026-12-15", "Dec 15"],
  ])("names %s to %s", (from, to, name) => {
    expect(formatWeekName(getRangeWeek([], from, to), now)).toBe(name);
  });

  it("says this week and last week", () => {
    expect(getRelativeWeekName(getRangeWeek([], "2026-12-20", "2026-12-26"), now)).toBe("This week");
    expect(getRelativeWeekName(getRangeWeek([], "2026-12-13", "2026-12-19"), now)).toBe("Last week");
    expect(getRelativeWeekName(getRangeWeek([], "2026-12-06", "2026-12-12"), now)).toBeNull();
  });
});

describe("hours", () => {
  const [week] = groupByCalendarWeek([
    makeDay(12, 14, [{ hours: 2 }, { hours: 1, category: "lunch", title: "Lunch" }]),
    makeDay(12, 15, [{ hours: 3, project: "Co-op" }, { hours: 1 }, { hours: 2, project: "Co-op", title: "Menus" }]),
  ]);

  it("leaves out breaks and lists each project's tasks once, longest project first", () => {
    expect(getWorkDuration(week)).toBe(8 * HOUR);
    expect(hasLeftOutTime(week)).toBe(true);
    expect(getProjectWork(week)).toEqual([
      { project: "Co-op", duration: 5 * HOUR, titles: ["Wireframes", "Menus"] },
      { project: "Storefront", duration: 3 * HOUR, titles: ["Wireframes"] },
    ]);
  });

  it("puts weekdays on the ridge, and a weekend day only when it was worked", () => {
    expect(getRidgeStops(week).stops.map((stop) => stop.label)).toEqual(["Mon", "Tue", "Wed", "Thu", "Fri"]);
    const [withSaturday] = groupByCalendarWeek([makeDay(12, 19, [{ hours: 10 }])]);
    const ridge = getRidgeStops(withSaturday);
    expect(ridge.stops.map((stop) => stop.label)).toEqual(["Mon", "Tue", "Wed", "Thu", "Fri", "Sat"]);
    expect(ridge.full).toBe(10 * HOUR);
  });

  it.each([
    ["2026-12-01", "2026-12-31", ["Nov 29", "Dec 6", "Dec 13", "Dec 20", "Dec 27"]],
    ["2026-09-01", "2026-12-31", ["Sep", "Oct", "Nov", "Dec"]],
    ["2025-01-01", "2026-12-31", ["2025", "2026"]],
  ])("groups longer dates (%s to %s)", (from, to, labels) => {
    const { stops } = getRidgeStops(getRangeWeek(week.days, from, to));
    expect(stops.map((stop) => stop.label)).toEqual(labels);
    expect(stops.reduce((sum, stop) => sum + stop.duration, 0)).toBe(8 * HOUR);
  });
});

describe("splitReportHours", () => {
  const report = (rows: string) => `Overview\n\n## Time by project\n\n${rows}\n\n## What was done\n\n- Menus`;

  it("reads the hours and keeps the text around them", () => {
    expect(splitReportHours(report("- Site: phase 2: 10h\n- Co-op: 2h 30m\n- **Total: 12h 30m**"))).toEqual({
      before: "Overview\n",
      rows: [
        { project: "Site: phase 2", label: "10h", share: 1 },
        { project: "Co-op", label: "2h 30m", share: 0.25 },
      ],
      after: "## What was done\n\n- Menus",
    });
  });

  it("leaves a section that was rewritten by hand as text", () => {
    expect(splitReportHours(report("Mostly the storefront."))).toBeNull();
    expect(splitReportHours("No hours here")).toBeNull();
  });
});
