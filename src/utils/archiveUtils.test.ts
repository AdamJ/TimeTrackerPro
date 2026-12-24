import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { DayRecord } from "@/contexts/TimeTrackingContext";
import {
  ALL_DATES,
  CUSTOM_DATES,
  formatDayShort,
  formatMonth,
  getArchiveMonths,
  getHourWindow,
  getStripBlocks,
  groupByWeek,
  isInPeriod,
} from "@/utils/archiveUtils";

const makeDay = (year: number, month: number, date: number, from = 9, to = 17): DayRecord => {
  const startTime = new Date(year, month - 1, date, from);
  const endTime = new Date(year, month - 1, date, to);
  return {
    id: `${year}-${month}-${date}`,
    date: startTime.toDateString(),
    totalDuration: 0,
    startTime,
    endTime,
    tasks: [{ id: "t", title: "Task", startTime, endTime, category: "c1" }],
  };
};

describe("archiveUtils", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 11, 24, 10));
  });
  afterEach(() => vi.useRealTimers());

  it("names the year only when it isn't this one", () => {
    expect(formatDayShort(new Date(2026, 11, 23))).toBe("Wed, Dec 23");
    expect(formatDayShort(new Date(2025, 11, 23))).toBe("Tue, Dec 23, 2025");
    expect(formatMonth("2026-11")).toBe("November");
    expect(formatMonth("2025-11")).toBe("November 2025");
  });

  it("lists months with days, newest first", () => {
    expect(getArchiveMonths([makeDay(2025, 12, 31), makeDay(2026, 12, 1), makeDay(2026, 12, 2)])).toEqual([
      "2026-12",
      "2025-12",
    ]);
  });

  it("matches days by local date, including both ends of a range", () => {
    // Late evening is already the next day in UTC for anyone west of it.
    const day = makeDay(2026, 11, 30, 22, 23);
    const none = { from: "", to: "" };
    expect(isInPeriod(day, "2026-11", none)).toBe(true);
    expect(isInPeriod(day, "2026-12", none)).toBe(false);
    expect(isInPeriod(day, ALL_DATES, none)).toBe(true);
    expect(isInPeriod(day, CUSTOM_DATES, none)).toBe(true);
    expect(isInPeriod(day, CUSTOM_DATES, { from: "2026-11-30", to: "2026-11-30" })).toBe(true);
    expect(isInPeriod(day, CUSTOM_DATES, { from: "2026-12-01", to: "" })).toBe(false);
  });

  it("groups days into weeks from Sunday, named by the days they hold", () => {
    const weeks = groupByWeek([
      makeDay(2026, 12, 23),
      makeDay(2026, 12, 20),
      makeDay(2026, 12, 18),
      makeDay(2026, 12, 14),
      makeDay(2026, 12, 2),
      makeDay(2026, 11, 30),
      makeDay(2025, 12, 5),
    ]);
    expect(weeks.map((week) => [week.label, week.days.length])).toEqual([
      ["This week", 2],
      ["Dec 14 to 18", 2],
      ["Nov 30 to Dec 2", 2],
      ["Dec 5, 2025", 1],
    ]);
  });

  it("draws every day on the same hours, cut off at midnight", () => {
    const early = makeDay(2026, 12, 23, 6, 8);
    const late = makeDay(2026, 12, 22, 20, 26);
    const hours = getHourWindow([early, late]);
    expect(hours).toEqual({ from: 6, to: 24 });
    const [block] = getStripBlocks(late, hours);
    expect(block.left).toBeCloseTo((14 / 18) * 100);
    expect(block.left + block.width).toBeCloseTo(100);
  });

  it("leaves out tasks with no end or no length", () => {
    const day = makeDay(2026, 12, 23);
    day.tasks = [{ ...day.tasks[0], endTime: undefined }, { ...day.tasks[0], endTime: day.startTime }];
    expect(getStripBlocks(day, { from: 8, to: 18 })).toEqual([]);
  });
});
