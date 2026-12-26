import type { DayRecord, Project, Task } from "@/contexts/TimeTrackingContext";
import type { TaskCategory } from "@/config/categories";
import { parseLocalDate, toLocalDateString } from "@/utils/initiativeUtils";
import {
  elapsedMs,
  END_BEFORE_START_MESSAGE,
  formatTimeForInput,
  roundToNearest15Minutes,
} from "@/utils/timeUtil";
import { formatClock, formatDayShort } from "@/utils/archiveUtils";

/** Select value for "No project" and "No category". */
export const NONE = "none";
/** Select value for a project that was deleted since. Kept unless the user picks another. */
export const DELETED_PROJECT = "deleted";

export interface TaskFields {
  title: string;
  description: string;
  /** A project id, `NONE`, or `DELETED_PROJECT`. */
  project: string;
  /** A category id or `NONE`. */
  category: string;
  /** "HH:MM". */
  start: string;
  /** "HH:MM", or empty for a saved task that never got an end time. */
  end: string;
}

export interface TaskDraft extends TaskFields {
  id: string;
  /** Marked for removal, and still listed so it can be put back. */
  removed: boolean;
}

export interface DayFields {
  /** "YYYY-MM-DD". */
  date: string;
  start: string;
  end: string;
  notes: string;
}

export interface DayDraft extends DayFields {
  tasks: TaskDraft[];
}

export interface FieldChange<Field extends string> {
  field: Field;
  /** What changed, in words: "End time changed from 11:30 AM". */
  text: string;
}

export interface DraftErrors {
  date?: string;
  end?: string;
  tasks: Record<string, { title?: string; end?: string }>;
}

const formatClockInput = (value: string): string => {
  if (!value) return "no time";
  const [hours, minutes] = value.split(":").map(Number);
  return formatClock(new Date(2000, 0, 1, hours, minutes));
};

const at = (day: Date, value: string): Date => {
  const [hours, minutes] = value.split(":").map(Number);
  const result = new Date(day);
  result.setHours(hours, minutes, 0, 0);
  return result;
};

const addDays = (date: Date, days: number): Date => {
  const result = new Date(date);
  result.setDate(result.getDate() + days);
  return result;
};

const endsOnLaterDate = (start: Date, end: Date): boolean =>
  toLocalDateString(end) > toLocalDateString(start);

/**
 * Typed start and end times as dates. Fields show times rounded to 15 minutes,
 * so the saved times are rounded first to find their dates. The end only falls
 * on the next date when it already did, such as for work past midnight.
 */
export const resolveSpan = (savedStart: Date, savedEnd: Date, start: string, end: string) => {
  const from = roundToNearest15Minutes(savedStart);
  const startTime = at(from, start);
  let endTime = at(from, end);
  if (endTime < startTime && endsOnLaterDate(from, roundToNearest15Minutes(savedEnd))) {
    endTime = addDays(endTime, 1);
  }
  return { startTime, endTime };
};

const toTaskFields = (task: Task, projects: Project[]): TaskFields => ({
  title: task.title,
  description: task.description ?? "",
  project: task.project
    ? projects.find((p) => p.name === task.project)?.id ?? DELETED_PROJECT
    : NONE,
  category: task.category || NONE,
  start: formatTimeForInput(task.startTime),
  end: task.endTime ? formatTimeForInput(task.endTime) : "",
});

export const createDayDraft = (day: DayRecord, projects: Project[]): DayDraft => ({
  date: toLocalDateString(day.startTime),
  start: formatTimeForInput(day.startTime),
  end: formatTimeForInput(day.endTime),
  notes: day.notes ?? "",
  tasks: day.tasks.map((task) => ({ id: task.id, removed: false, ...toTaskFields(task, projects) })),
});

/** A blank task that starts where the day's last task ended. */
export const createTaskDraft = (draft: DayDraft): TaskDraft => {
  const start = draft.tasks
    .filter((task) => !task.removed && task.end)
    .reduce((latest, task) => (task.end > latest ? task.end : latest), draft.start);
  return {
    id: crypto.randomUUID(),
    removed: false,
    title: "",
    description: "",
    project: NONE,
    category: NONE,
    start,
    end: draft.end > start ? draft.end : start,
  };
};

const DAY_FIELD_LABELS: Record<keyof DayFields, string> = {
  date: "Date",
  start: "Start time",
  end: "End time",
  notes: "Notes",
};

export const getDayChanges = (day: DayRecord, draft: DayDraft): FieldChange<keyof DayFields>[] => {
  const saved = createDayDraft(day, []);
  return (Object.keys(DAY_FIELD_LABELS) as (keyof DayFields)[])
    .filter((field) => draft[field] !== saved[field])
    .map((field) => {
      const from =
        field === "notes"
          ? ""
          : ` from ${field === "date" ? formatDayShort(day.startTime) : formatClockInput(saved[field])}`;
      return { field, text: `${DAY_FIELD_LABELS[field]} changed${from}` };
    });
};

/** What changed in a saved task. A new task counts as one change by itself. */
export const getTaskChanges = (
  saved: Task,
  draft: TaskDraft,
  projects: Project[],
  categories: TaskCategory[]
): FieldChange<keyof TaskFields>[] => {
  const before = toTaskFields(saved, projects);
  const from: Record<keyof TaskFields, string> = {
    title: `Title changed from ${before.title}`,
    project: `Project changed from ${saved.project || "none"}`,
    category: `Category changed from ${categories.find((c) => c.id === saved.category)?.name ?? "none"}`,
    start: `Start time changed from ${formatClockInput(before.start)}`,
    end: `End time changed from ${formatClockInput(before.end)}`,
    description: "Description changed",
  };
  return (Object.keys(from) as (keyof TaskFields)[])
    .filter((field) => draft[field] !== before[field])
    .map((field) => ({ field, text: from[field] }));
};

export const getChangeCount = (
  day: DayRecord,
  draft: DayDraft,
  projects: Project[],
  categories: TaskCategory[]
): number =>
  draft.tasks.reduce((count, task) => {
    const saved = day.tasks.find((t) => t.id === task.id);
    if (!saved || task.removed) return count + 1;
    return count + getTaskChanges(saved, task, projects, categories).length;
  }, getDayChanges(day, draft).length);

const latestEndId = (tasks: Task[]): string | undefined =>
  tasks.reduce<Task | undefined>(
    (latest, task) => (task.endTime && (!latest?.endTime || task.endTime > latest.endTime) ? task : latest),
    undefined
  )?.id;

/**
 * The saved task with the draft's changes, on the day's original date. Whatever
 * wasn't changed keeps its exact saved value.
 */
export const applyTaskDraft = (day: DayRecord, draft: TaskDraft, projects: Project[]): Task => {
  const saved = day.tasks.find((t) => t.id === draft.id);
  const before = saved && toTaskFields(saved, projects);
  const task: Task = saved
    ? { ...saved }
    : { id: draft.id, title: "", startTime: day.startTime };

  if (draft.title !== before?.title) task.title = draft.title.trim();
  if (draft.description !== before?.description) task.description = draft.description.trim() || undefined;
  if (draft.category !== before?.category) task.category = draft.category === NONE ? undefined : draft.category;
  if (draft.project !== before?.project) {
    const project = projects.find((p) => p.id === draft.project);
    task.project = project?.name;
    task.client = project?.client || undefined;
  }
  if (draft.start !== before?.start || draft.end !== before?.end) {
    const savedEnd = saved?.endTime ?? saved?.startTime ?? day.endTime;
    const span = resolveSpan(task.startTime, savedEnd, draft.start, draft.end || draft.start);
    // A new task after midnight, on a day that ran past it.
    if (!saved && span.startTime < roundToNearest15Minutes(day.startTime) && endsOnLaterDate(day.startTime, day.endTime)) {
      span.startTime = addDays(span.startTime, 1);
      if (span.endTime < span.startTime) span.endTime = addDays(span.endTime, 1);
    }
    task.startTime = span.startTime;
    task.endTime = draft.end ? span.endTime : undefined;
    task.duration = draft.end ? elapsedMs(span.startTime, span.endTime) : saved?.duration;
  }
  return task;
};

export const getDraftErrors = (day: DayRecord, draft: DayDraft, projects: Project[]): DraftErrors => {
  const errors: DraftErrors = { tasks: {} };
  if (!draft.date) errors.date = "Enter a date.";
  const span = resolveSpan(day.startTime, day.endTime, draft.start, draft.end);
  if (span.endTime < span.startTime) errors.end = END_BEFORE_START_MESSAGE;

  for (const task of draft.tasks) {
    if (task.removed) continue;
    const saved = day.tasks.find((t) => t.id === task.id);
    const before = saved && toTaskFields(saved, projects);
    const problems: DraftErrors["tasks"][string] = {};
    if (!task.title.trim()) problems.title = "Enter a title.";
    // A saved task's times are only checked once they're changed.
    if (task.start !== before?.start || task.end !== before?.end) {
      const result = applyTaskDraft(day, task, projects);
      if (result.endTime && result.endTime < result.startTime) problems.end = END_BEFORE_START_MESSAGE;
    }
    if (problems.title || problems.end) errors.tasks[task.id] = problems;
  }
  return errors;
};

export const hasErrors = (errors: DraftErrors): boolean =>
  Boolean(errors.date || errors.end || Object.keys(errors.tasks).length);

/**
 * The whole day as one update, so a save is a single `updateArchivedDay`. The
 * last task's end is rounded like the day's end, so the two stay equal; its
 * duration isn't recomputed for that.
 */
export const buildDayUpdate = (
  day: DayRecord,
  draft: DayDraft,
  projects: Project[]
): Partial<DayRecord> => {
  const span = resolveSpan(day.startTime, day.endTime, draft.start, draft.end);
  // Rounded for the count of days, since daylight saving makes some an hour shorter.
  const dayShift = Math.round(
    (parseLocalDate(draft.date).getTime() - parseLocalDate(toLocalDateString(day.startTime)).getTime()) / 86_400_000
  );
  const lastId = latestEndId(day.tasks);
  const tasks = draft.tasks
    .filter((task) => !task.removed)
    .map((task) => {
      const result = applyTaskDraft(day, task, projects);
      const endTime =
        result.endTime && result.id === lastId ? roundToNearest15Minutes(result.endTime) : result.endTime;
      return {
        ...result,
        startTime: addDays(result.startTime, dayShift),
        endTime: endTime && addDays(endTime, dayShift),
      };
    });
  const startTime = addDays(span.startTime, dayShift);

  return {
    date: startTime.toDateString(),
    startTime,
    endTime: addDays(span.endTime, dayShift),
    // An empty string clears the notes. The services read undefined as "unchanged".
    notes: draft.notes,
    totalDuration: tasks.reduce((total, task) => total + (task.duration || 0), 0),
    tasks,
  };
};
