// What the Weekly Report page shows about a week: its name, its work hours,
// the days (or longer stretches) on the ridge, and the reports kept for it.
import { parseLocalDate, toLocalDateString } from "@/utils/initiativeUtils";
import {
  type ArchivedDay,
  EXCLUDED_CATEGORIES,
  getWeekEnd,
  getWeekStart,
  groupByDateRange,
  type ReportTone,
  type Task,
  type WeekGroup,
  weekKey,
} from "@/utils/reportUtils";

export interface ReportKind {
  tone: ReportTone;
  name: string;
  /** For the tabs on a phone. */
  shortName: string;
  description: string;
  /** The title on a printed report. */
  printTitle: string;
}

export const REPORT_KINDS: ReportKind[] = [
  {
    tone: "standup",
    name: "Team update",
    shortName: "Team",
    description: "Three to five sentences on what got done, ready for a standup or team chat.",
    printTitle: "Weekly Team Update",
  },
  {
    tone: "client",
    name: "Client update",
    shortName: "Client",
    description: "Three to five sentences on results and progress, ready to send to a client.",
    printTitle: "Weekly Client Update",
  },
  {
    tone: "retrospective",
    name: "Reflection",
    shortName: "Reflection",
    description: "Three to five sentences for yourself on what went well and what shifted.",
    printTitle: "Weekly Retrospective",
  },
  {
    tone: "report",
    name: "Full report",
    shortName: "Full",
    description: "A report in sections: hours, what was done, challenges, and what’s next.",
    printTitle: "Weekly Report",
  },
];

export const getReportKind = (tone: ReportTone): ReportKind =>
  REPORT_KINDS.find((kind) => kind.tone === tone) ?? REPORT_KINDS[0];

// ---------------------------------------------------------------------------
// Choosing a week
// ---------------------------------------------------------------------------

/** The nearest weeks with tracked time on either side. `weeks` runs newest first. */
export function getNeighborWeeks(weeks: WeekGroup[], week: WeekGroup): { previous?: WeekGroup; next?: WeekGroup } {
  return {
    previous: weeks.find((w) => w.weekEnd < week.weekStart),
    next: [...weeks].reverse().find((w) => w.weekStart > week.weekEnd),
  };
}

/** The days between two "YYYY-MM-DD" values, both included, by local date. */
export const getRangeWeek = (days: ArchivedDay[], from: string, to: string): WeekGroup =>
  groupByDateRange(days, parseLocalDate(from), parseLocalDate(to));

const isCalendarWeek = ({ weekStart, weekEnd }: WeekGroup) =>
  weekStart.getTime() === getWeekStart(weekStart).getTime() &&
  toLocalDateString(getWeekEnd(weekStart)) === toLocalDateString(weekEnd);

/**
 * The key a week's reports and notes are stored under. Custom dates also name
 * their last day, so they never open the report of a week that starts the same day.
 */
export function getReportKey(week: WeekGroup, project = ""): string {
  const dates = isCalendarWeek(week)
    ? weekKey(week.weekStart)
    : `${toLocalDateString(week.weekStart)}_to_${toLocalDateString(week.weekEnd)}`;
  return project ? `${dates}_${project}` : dates;
}

// ---------------------------------------------------------------------------
// Names
// ---------------------------------------------------------------------------

const formatDate = (date: Date, withYear: boolean) =>
  date.toLocaleDateString("en-US", { month: "short", day: "numeric", ...(withYear && { year: "numeric" }) });

/** "Dec 13 to 19", with the year once it isn't this one. */
export function formatWeekName({ weekStart, weekEnd }: WeekGroup, now = new Date()): string {
  const sameYear = weekStart.getFullYear() === weekEnd.getFullYear();
  const showYear = !sameYear || weekEnd.getFullYear() !== now.getFullYear();
  const start = formatDate(weekStart, !sameYear);
  if (toLocalDateString(weekStart) === toLocalDateString(weekEnd)) return formatDate(weekStart, showYear);
  const end =
    sameYear && weekStart.getMonth() === weekEnd.getMonth()
      ? `${weekEnd.getDate()}${showYear ? `, ${weekEnd.getFullYear()}` : ""}`
      : formatDate(weekEnd, showYear);
  return `${start} to ${end}`;
}

export function getRelativeWeekName({ weekStart }: WeekGroup, now = new Date()): string | null {
  const thisWeek = getWeekStart(now);
  if (weekStart.getTime() === thisWeek.getTime()) return "This week";
  thisWeek.setDate(thisWeek.getDate() - 7);
  return weekStart.getTime() === thisWeek.getTime() ? "Last week" : null;
}

// ---------------------------------------------------------------------------
// Hours
// ---------------------------------------------------------------------------

const isWork = (task: Task) => !EXCLUDED_CATEGORIES.has(task.category?.toLowerCase() ?? "");
const sumDurations = (tasks: Task[]) => tasks.reduce((sum, task) => sum + Math.max(0, task.duration), 0);

/** The tasks a report is written from. Breaks, lunch, personal, and admin time are left out. */
export const getWorkTasks = (week: WeekGroup): Task[] => week.days.flatMap((day) => day.tasks.filter(isWork));

export const hasLeftOutTime = (week: WeekGroup): boolean =>
  week.days.some((day) => day.tasks.some((task) => !isWork(task)));

export const getWorkDuration = (week: WeekGroup): number => sumDurations(getWorkTasks(week));

export interface ProjectWork {
  project: string;
  duration: number;
  /** Each task's title once, in the order it was worked on. */
  titles: string[];
}

/** What a report draws from, the project with the most time first. */
export function getProjectWork(week: WeekGroup): ProjectWork[] {
  const byProject = new Map<string, Task[]>();
  for (const task of getWorkTasks(week)) {
    const project = task.project?.trim() || "No project";
    byProject.set(project, [...(byProject.get(project) ?? []), task]);
  }
  return [...byProject]
    .map(([project, tasks]) => ({
      project,
      duration: sumDurations(tasks),
      titles: [...new Set(tasks.map((task) => task.title.trim()).filter(Boolean))],
    }))
    .sort((a, b) => b.duration - a.duration);
}

export interface RidgeStop {
  key: string;
  label: string;
  duration: number;
}

const HOUR = 3_600_000;
const DAY = 24 * HOUR;
const MAX_LONG_STOPS = 6;

/**
 * One summit per day for up to a week, then per week, month, or year for longer
 * dates. `full` is the time that makes a summit full height.
 */
export function getRidgeStops(week: WeekGroup): { stops: RidgeStop[]; full: number } {
  const work = week.days.map((day) => ({ date: new Date(day.date), duration: sumDurations(day.tasks.filter(isWork)) }));
  const dayCount = Math.round((week.weekEnd.getTime() - week.weekStart.getTime()) / DAY);
  const collect = (startOf: (date: Date) => Date, label: (date: Date) => string): RidgeStop[] => {
    const stops = new Map<string, RidgeStop>();
    for (let i = 0; i < Math.max(1, dayCount); i++) {
      const date = new Date(week.weekStart);
      date.setDate(date.getDate() + i);
      const start = startOf(date);
      const key = toLocalDateString(start);
      if (!stops.has(key)) stops.set(key, { key, label: label(start), duration: 0 });
    }
    for (const { date, duration } of work) {
      const stop = stops.get(toLocalDateString(startOf(date)));
      if (stop) stop.duration += duration;
    }
    return [...stops.values()];
  };
  const withFull = (stops: RidgeStop[], hours: number) => ({
    stops,
    full: Math.max(hours * HOUR, ...stops.map((stop) => stop.duration)),
  });

  if (dayCount <= 7) {
    const days = collect((date) => date, (date) => date.toLocaleDateString("en-US", { weekday: "short" }));
    // An empty Saturday or Sunday isn't worth a stop.
    const shown = days.filter((day) => day.duration > 0 || ![0, 6].includes(parseLocalDate(day.key).getDay()));
    return withFull(shown.length > 0 ? shown : days, 8);
  }
  const weeks = collect(getWeekStart, (date) => formatDate(date, false));
  if (weeks.length <= MAX_LONG_STOPS) return withFull(weeks, 40);
  const months = collect(
    (date) => new Date(date.getFullYear(), date.getMonth(), 1),
    (date) => date.toLocaleDateString("en-US", { month: "short" })
  );
  if (months.length <= MAX_LONG_STOPS) return withFull(months, 160);
  return withFull(
    collect((date) => new Date(date.getFullYear(), 0, 1), (date) => String(date.getFullYear())).slice(-MAX_LONG_STOPS),
    1920
  );
}

// ---------------------------------------------------------------------------
// A Full report on screen
// ---------------------------------------------------------------------------

export interface HoursRow {
  project: string;
  label: string;
  /** Share of the longest row, 0 to 1. */
  share: number;
}

const HOURS_HEADING = "## Time by project";
const DURATION = /^(?:(\d+)h)?\s?(?:(\d+)m)?$/;

/**
 * Pulls "Time by project" out of a Full report so it can be drawn as bars.
 * Returns null when the section is gone or was rewritten by hand; the text is
 * then shown as it is.
 */
export function splitReportHours(markdown: string): { before: string; rows: HoursRow[]; after: string } | null {
  const lines = markdown.split("\n");
  const heading = lines.findIndex((line) => line.trim() === HOURS_HEADING);
  if (heading < 0) return null;
  const next = lines.findIndex((line, i) => i > heading && /^#{1,6} /.test(line));
  const end = next < 0 ? lines.length : next;

  const rows: Array<{ project: string; label: string; minutes: number }> = [];
  for (const line of lines.slice(heading + 1, end)) {
    if (!line.trim() || /^- \*\*Total: .+\*\*$/.test(line.trim())) continue;
    const [, project, label] = /^- (.+): ([^:]+)$/.exec(line.trim()) ?? [];
    const [match, hours, minutes] = DURATION.exec(label ?? "") ?? [];
    if (!match) return null;
    rows.push({ project, label, minutes: Number(hours ?? 0) * 60 + Number(minutes ?? 0) });
  }
  if (rows.length === 0) return null;
  const longest = Math.max(1, ...rows.map((row) => row.minutes));
  return {
    before: lines.slice(0, heading).join("\n"),
    rows: rows.map(({ project, label, minutes }) => ({ project, label, share: minutes / longest })),
    after: lines.slice(end).join("\n"),
  };
}
