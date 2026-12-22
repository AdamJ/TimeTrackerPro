import type {
  DayRecord,
  Initiative,
  PlannedTask,
  Project,
  Task,
} from "@/contexts/TimeTrackingContext";
import {
  parseLocalDate,
  resolveInitiativeDeadline,
  resolveInitiativeStart,
} from "@/utils/initiativeUtils";

// ---------------------------------------------------------------------------
// Tracked time index
// ---------------------------------------------------------------------------

export interface TrackedSession {
  taskId: string;
  start: Date;
  duration: number; // milliseconds, never negative
  project?: string;
}

/**
 * Every timed task (archived days plus the open day) keyed by id. The archive
 * is the source of truth for a session's duration and date: a planned task's
 * `timeEntries[].duration` is a denormalized copy that can drift after an
 * archive edit, and `timeEntries[].date` is a UTC day.
 */
export function buildSessionIndex(
  archivedDays: DayRecord[],
  currentTasks: Task[] = []
): Map<string, TrackedSession> {
  const index = new Map<string, TrackedSession>();
  const add = (task: Task) => {
    index.set(task.id, {
      taskId: task.id,
      start: new Date(task.startTime),
      duration: Math.max(0, task.duration ?? 0),
      project: task.project,
    });
  };
  archivedDays.forEach((day) => day.tasks.forEach(add));
  currentTasks.forEach(add);
  return index;
}

/** A planned task's sessions, read from the archive with the stored entry as fallback. */
export function getPlannedTaskSessions(
  plannedTask: PlannedTask,
  index: Map<string, TrackedSession>
): TrackedSession[] {
  return (plannedTask.timeEntries ?? []).map((entry) => {
    const tracked = index.get(entry.taskId);
    if (tracked) return tracked;
    return {
      taskId: entry.taskId,
      start: parseLocalDate(entry.date),
      duration: Math.max(0, entry.duration ?? 0),
      project: plannedTask.project,
    };
  });
}

// ---------------------------------------------------------------------------
// Date ranges
// ---------------------------------------------------------------------------

export type ProgressRange = "week" | "month" | "quarter" | "all";

export interface DateWindow {
  start: Date | null; // null = open-ended
  end: Date | null;
}

export const PROGRESS_RANGE_LABELS: Record<ProgressRange, string> = {
  week: "This week",
  month: "This month",
  quarter: "This quarter",
  all: "All time",
};

/** Local-time window for a range. Weeks start on Sunday, matching the Report page. */
export function getRangeWindow(range: ProgressRange, today: Date = new Date()): DateWindow {
  const y = today.getFullYear();
  const m = today.getMonth();
  if (range === "week") {
    const start = new Date(y, m, today.getDate() - today.getDay());
    const end = new Date(start.getFullYear(), start.getMonth(), start.getDate() + 6, 23, 59, 59, 999);
    return { start, end };
  }
  if (range === "month") {
    return { start: new Date(y, m, 1), end: new Date(y, m + 1, 0, 23, 59, 59, 999) };
  }
  if (range === "quarter") {
    const q = Math.floor(m / 3);
    return { start: new Date(y, q * 3, 1), end: new Date(y, q * 3 + 3, 0, 23, 59, 59, 999) };
  }
  return { start: null, end: null };
}

export function isInWindow(date: Date, window: DateWindow): boolean {
  const t = date.getTime();
  if (window.start && t < window.start.getTime()) return false;
  if (window.end && t > window.end.getTime()) return false;
  return true;
}

/** The initiative's own span, from its start to the end of its deadline day. */
export function getInitiativeWindow(initiative: Initiative): DateWindow {
  const start = resolveInitiativeStart(initiative);
  const deadline = resolveInitiativeDeadline(initiative);
  return {
    start: new Date(start.getFullYear(), start.getMonth(), start.getDate()),
    end: deadline
      ? new Date(deadline.getFullYear(), deadline.getMonth(), deadline.getDate(), 23, 59, 59, 999)
      : null,
  };
}

// ---------------------------------------------------------------------------
// Initiative association
// ---------------------------------------------------------------------------

/** Board tasks explicitly linked to an initiative (`PlannedTask.initiativeId`). */
export function getLinkedTasks(initiative: Initiative, plannedTasks: PlannedTask[]): PlannedTask[] {
  return plannedTasks.filter((task) => task.initiativeId === initiative.id);
}

/**
 * The initiative a task is linked to, or undefined when unlinked or when the
 * link points at an initiative that no longer exists (deleted on another
 * device before this one cleaned up the link).
 */
export function resolveTaskInitiative(
  task: PlannedTask,
  initiatives: Initiative[]
): Initiative | undefined {
  if (!task.initiativeId) return undefined;
  return initiatives.find((i) => i.id === task.initiativeId);
}

/**
 * Unlinked board tasks that look like they belong to an initiative: same
 * project (board tasks store the project by name, initiatives by id), with a
 * tracked session inside the initiative's span, or created inside it when
 * nothing is tracked yet. Used only to suggest links, never to count.
 */
export function getSuggestedInitiativeTasks(
  initiative: Initiative,
  plannedTasks: PlannedTask[],
  projects: Project[],
  index: Map<string, TrackedSession>,
  initiatives: Initiative[] = [initiative]
): PlannedTask[] {
  const project = projects.find((p) => p.id === initiative.projectId);
  if (!project) return [];
  const window = getInitiativeWindow(initiative);
  return plannedTasks.filter((task) => {
    if (task.project !== project.name) return false;
    if (resolveTaskInitiative(task, initiatives)) return false;
    const sessions = getPlannedTaskSessions(task, index);
    if (sessions.length > 0) return sessions.some((s) => isInWindow(s.start, window));
    return isInWindow(new Date(task.createdAt), window);
  });
}

// ---------------------------------------------------------------------------
// Rollups
// ---------------------------------------------------------------------------

export type RiskReason = "overdue" | "blocked" | "behind";

export const RISK_LABELS: Record<RiskReason, string> = {
  overdue: "Past deadline",
  blocked: "Has blocked tasks",
  behind: "Deadline soon, under half done",
};

export const AT_RISK_DAYS = 14;

export interface InitiativeProgress {
  initiative: Initiative;
  project?: Project;
  tasks: PlannedTask[];
  doneCount: number;
  totalCount: number;
  percentDone: number; // 0-100, rounded
  msInRange: number;
  msTotal: number;
  deadline: Date | null;
  daysRemaining: number | null; // negative when overdue
  risk: RiskReason | null;
}

const MS_PER_DAY = 24 * 60 * 60 * 1000;

/** Whole local calendar days from `today` to `deadline` (0 on the day itself). */
export function daysUntil(deadline: Date, today: Date = new Date()): number {
  const a = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate());
  const b = Date.UTC(deadline.getFullYear(), deadline.getMonth(), deadline.getDate());
  return Math.round((b - a) / MS_PER_DAY);
}

/**
 * At risk when not Done and: past its deadline, or any linked task is Blocked,
 * or the deadline is within AT_RISK_DAYS with fewer than half its tasks done.
 * The first matching reason wins, in that order.
 */
export function getInitiativeRisk(
  initiative: Initiative,
  tasks: PlannedTask[],
  today: Date = new Date()
): RiskReason | null {
  if (initiative.status === "done") return null;
  const deadline = resolveInitiativeDeadline(initiative);
  const days = deadline ? daysUntil(deadline, today) : null;
  if (days !== null && days < 0) return "overdue";
  if (tasks.some((t) => t.status === "blocked")) return "blocked";
  if (days !== null && days <= AT_RISK_DAYS && tasks.length > 0) {
    const done = tasks.filter((t) => t.status === "done").length;
    if (done / tasks.length < 0.5) return "behind";
  }
  return null;
}

function sumSessions(sessions: TrackedSession[], window: DateWindow): number {
  return sessions.reduce((sum, s) => (isInWindow(s.start, window) ? sum + s.duration : sum), 0);
}

export function getInitiativeProgress(
  initiative: Initiative,
  plannedTasks: PlannedTask[],
  projects: Project[],
  index: Map<string, TrackedSession>,
  range: DateWindow,
  today: Date = new Date()
): InitiativeProgress {
  const tasks = getLinkedTasks(initiative, plannedTasks);
  const sessions = tasks.flatMap((t) => getPlannedTaskSessions(t, index));
  const doneCount = tasks.filter((t) => t.status === "done").length;
  const deadline = resolveInitiativeDeadline(initiative);
  return {
    initiative,
    project: projects.find((p) => p.id === initiative.projectId),
    tasks,
    doneCount,
    totalCount: tasks.length,
    percentDone: tasks.length === 0 ? 0 : Math.round((doneCount / tasks.length) * 100),
    msInRange: sumSessions(sessions, range),
    msTotal: sumSessions(sessions, { start: null, end: null }),
    deadline,
    daysRemaining: deadline ? daysUntil(deadline, today) : null,
    risk: getInitiativeRisk(initiative, tasks, today),
  };
}

export interface ProgressSummary {
  trackedMs: number;
  linkedMs: number;
  linkedPercent: number; // 0-100, rounded
  activeInitiatives: number;
  atRiskInitiatives: number;
  unplannedByProject: { project: string; ms: number }[];
}

/**
 * Totals for the dashboard header and the Unplanned time section. "Linked"
 * time is any session of a board task linked to one of `rows`' initiatives.
 * A timed task can only belong to one board task, so nothing double counts.
 */
export function getProgressSummary(
  rows: InitiativeProgress[],
  index: Map<string, TrackedSession>,
  range: DateWindow,
  projectName?: string
): ProgressSummary {
  const linkedIds = new Set<string>();
  rows.forEach((row) => {
    row.tasks.forEach((task) => {
      getPlannedTaskSessions(task, index).forEach((s) => linkedIds.add(s.taskId));
    });
  });

  let trackedMs = 0;
  let linkedMs = 0;
  const unplanned = new Map<string, number>();
  index.forEach((session) => {
    if (!isInWindow(session.start, range)) return;
    if (projectName && session.project !== projectName) return;
    trackedMs += session.duration;
    if (linkedIds.has(session.taskId)) {
      linkedMs += session.duration;
    } else {
      const key = session.project || "No project";
      unplanned.set(key, (unplanned.get(key) ?? 0) + session.duration);
    }
  });

  return {
    trackedMs,
    linkedMs,
    linkedPercent: trackedMs === 0 ? 0 : Math.round((linkedMs / trackedMs) * 100),
    activeInitiatives: rows.filter((r) => r.initiative.status !== "done").length,
    atRiskInitiatives: rows.filter((r) => r.risk !== null).length,
    unplannedByProject: [...unplanned.entries()]
      .filter(([, ms]) => ms > 0)
      .map(([project, ms]) => ({ project, ms }))
      .sort((a, b) => b.ms - a.ms),
  };
}

/** Deadline ascending, initiatives without a deadline last, then by name. */
export function compareByDeadline(a: InitiativeProgress, b: InitiativeProgress): number {
  if (a.deadline && b.deadline) {
    const diff = a.deadline.getTime() - b.deadline.getTime();
    if (diff !== 0) return diff;
  } else if (a.deadline) {
    return -1;
  } else if (b.deadline) {
    return 1;
  }
  return a.initiative.name.localeCompare(b.initiative.name);
}

/** "Q2 2027" for a quarter deadline, else a short date. */
export function formatDeadline(row: InitiativeProgress): string {
  if (!row.deadline) return "No deadline";
  const { deadlineType, deadlineQuarter, deadlineYear } = row.initiative;
  if (deadlineType === "quarter" && deadlineQuarter && deadlineYear) {
    return `Q${deadlineQuarter} ${deadlineYear}`;
  }
  return row.deadline.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

/** "3 days left", "Due today", "2 days overdue", or empty when done or undated. */
export function formatDaysRemaining(row: InitiativeProgress): string {
  if (row.daysRemaining === null) return "";
  if (row.initiative.status === "done") return "";
  if (row.daysRemaining === 0) return "Due today";
  if (row.daysRemaining < 0) {
    const n = Math.abs(row.daysRemaining);
    return `${n} ${n === 1 ? "day" : "days"} overdue`;
  }
  return `${row.daysRemaining} ${row.daysRemaining === 1 ? "day" : "days"} left`;
}
