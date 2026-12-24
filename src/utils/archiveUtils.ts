import type { DayRecord } from "@/contexts/TimeTrackingContext";
import { parseLocalDate, toLocalDateString } from "@/utils/initiativeUtils";
import { getWeekStart } from "@/utils/reportUtils";
import { splitClockTime } from "@/utils/timeUtil";

const plural = (count: number, noun: string) => `${count} ${noun}${count === 1 ? "" : "s"}`;
export const countDays = (count: number) => plural(count, "day");
export const countTasks = (count: number) => plural(count, "task");
export const countChanges = (count: number) => plural(count, "change");

export const formatMoney = (amount: number): string =>
  amount.toLocaleString("en-US", { style: "currency", currency: "USD" });

/** "9:00 AM", without a leading zero. */
export const formatClock = (date: Date): string => {
  const { time, period } = splitClockTime(date);
  return `${time} ${period}`;
};

const isThisYear = (date: Date) => date.getFullYear() === new Date().getFullYear();
const formatter = (options: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("en-US", options);
const weekdayFormat = formatter({ weekday: "short", month: "short", day: "numeric" });
const weekdayYearFormat = formatter({ weekday: "short", month: "short", day: "numeric", year: "numeric" });
const dateFormat = formatter({ month: "short", day: "numeric" });
const dateYearFormat = formatter({ month: "short", day: "numeric", year: "numeric" });
const monthFormat = formatter({ month: "long" });
const monthYearFormat = formatter({ month: "long", year: "numeric" });

/** "Wed, Dec 23", with the year when it isn't this one. */
export const formatDayShort = (date: Date): string =>
  (isThisYear(date) ? weekdayFormat : weekdayYearFormat).format(date);

// ---------- Which dates to show ----------

/** "all", "custom", or a month as "YYYY-MM". */
export type ArchivePeriod = string;
export const ALL_DATES = "all";
export const CUSTOM_DATES = "custom";

export const getMonthKey = (date: Date): string => toLocalDateString(date).slice(0, 7);

export const formatMonth = (key: string): string => {
  const date = parseLocalDate(`${key}-01`);
  return (isThisYear(date) ? monthFormat : monthYearFormat).format(date);
};

/** Every month with an archived day, newest first. */
export const getArchiveMonths = (days: DayRecord[]): string[] =>
  [...new Set(days.map((day) => getMonthKey(day.startTime)))].sort().reverse();

/** Dates as "YYYY-MM-DD", either of which can be empty. Both are included. */
export interface DateRange {
  from: string;
  to: string;
}

export const isInPeriod = (day: DayRecord, period: ArchivePeriod, range: DateRange): boolean => {
  if (period === ALL_DATES) return true;
  const date = toLocalDateString(day.startTime);
  if (period === CUSTOM_DATES) return (!range.from || date >= range.from) && (!range.to || date <= range.to);
  return date.startsWith(period);
};

// ---------- Weeks ----------

export interface ArchiveWeek {
  key: string;
  label: string;
  /** Newest first. */
  days: DayRecord[];
}

const formatWeek = (days: DayRecord[]): string => {
  const last = days[0].startTime;
  const first = days[days.length - 1].startTime;
  const end = (isThisYear(last) ? dateFormat : dateYearFormat).format(last);
  if (toLocalDateString(first) === toLocalDateString(last)) return end;
  const sameMonth = getMonthKey(first) === getMonthKey(last);
  if (sameMonth && isThisYear(last)) return `${dateFormat.format(first)} to ${last.getDate()}`;
  return `${dateFormat.format(first)} to ${end}`;
};

/** Days in weeks from Sunday, like the Weekly Report. Expects days newest first. */
export const groupByWeek = (days: DayRecord[], now = new Date()): ArchiveWeek[] => {
  const weeks = new Map<string, DayRecord[]>();
  for (const day of days) {
    const key = toLocalDateString(getWeekStart(day.startTime));
    weeks.set(key, [...(weeks.get(key) ?? []), day]);
  }
  const thisWeek = toLocalDateString(getWeekStart(now));
  return [...weeks].map(([key, weekDays]) => ({
    key,
    label: key === thisWeek ? "This week" : formatWeek(weekDays),
    days: weekDays,
  }));
};

// ---------- The strip of a day's tasks ----------

/** Hours of the day the strips run between. */
export interface HourWindow {
  from: number;
  to: number;
}

/** Hours since midnight of the day it started, so work past midnight goes above 24. */
const hoursInto = (day: DayRecord, time: Date): number => {
  const midnight = new Date(day.startTime);
  midnight.setHours(0, 0, 0, 0);
  return (time.getTime() - midnight.getTime()) / 3_600_000;
};

/** One window for every listed day, so their strips can be compared. */
export const getHourWindow = (days: DayRecord[]): HourWindow =>
  days.reduce(
    (hours, day) => ({
      from: Math.min(hours.from, Math.floor(hoursInto(day, day.startTime))),
      to: Math.max(hours.to, Math.min(24, Math.ceil(hoursInto(day, day.endTime)))),
    }),
    { from: 8, to: 18 }
  );

export interface StripBlock {
  id: string;
  category?: string;
  /** Percent of the strip's width. */
  left: number;
  width: number;
}

export const getStripBlocks = (day: DayRecord, { from, to }: HourWindow): StripBlock[] =>
  day.tasks.flatMap((task) => {
    if (!task.endTime) return [];
    const start = Math.max(from, hoursInto(day, task.startTime));
    const end = Math.min(to, hoursInto(day, task.endTime));
    if (end <= start) return [];
    const scale = 100 / (to - from);
    return [{ id: task.id, category: task.category, left: (start - from) * scale, width: (end - start) * scale }];
  });
