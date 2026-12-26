import type { DayRecord, Project } from "@/contexts/TimeTrackingContext";
import {
  buildDayUpdate,
  createDayDraft,
  createTaskDraft,
  getDraftErrors,
  type DayDraft,
  type DraftErrors,
  type TaskDraft,
} from "@/utils/archiveDraft";
import { toLocalDateString } from "@/utils/initiativeUtils";
import { END_BEFORE_START_MESSAGE } from "@/utils/timeUtil";

const LAST_TIME = "23:45";

const at = (hours: number): Date => {
  const date = new Date();
  date.setDate(date.getDate() - 1);
  date.setHours(hours, 0, 0, 0);
  return date;
};

/** Yesterday, the latest day that can be over. "YYYY-MM-DD". */
export const getLatestPastDate = (): string => toLocalDateString(at(0));

const addHour = (time: string): string => {
  const [hours, minutes] = time.split(":");
  return hours === "23" ? LAST_TIME : `${String(Number(hours) + 1).padStart(2, "0")}:${minutes}`;
};

/** An hour long, starting where the last task ended. */
export const createPastTask = (draft: DayDraft): TaskDraft => {
  const task = createTaskDraft(draft);
  return { ...task, end: addHour(task.start) };
};

export const copyPastTask = (task: TaskDraft): TaskDraft => ({
  ...task,
  id: crypto.randomUUID(),
  title: task.title.trim() && `${task.title.trim()} (copy)`,
});

/** An empty day, 9:00 to 17:00 yesterday, and what its form starts with. */
export const createPastDay = (): { day: DayRecord; draft: DayDraft } => {
  const startTime = at(9);
  const day: DayRecord = {
    id: "",
    date: startTime.toDateString(),
    startTime,
    endTime: at(17),
    totalDuration: 0,
    tasks: [],
  };
  const draft = createDayDraft(day, []);
  return { day, draft: { ...draft, tasks: [createPastTask(draft)] } };
};

/** The day editor's checks, plus a date before today and no empty tasks. */
export const getPastDayErrors = (day: DayRecord, draft: DayDraft, projects: Project[]): DraftErrors => {
  const errors = getDraftErrors(day, draft, projects);
  if (draft.date > getLatestPastDate()) errors.date = "Pick a date before today.";
  for (const task of draft.tasks) {
    if (task.end <= task.start) {
      errors.tasks[task.id] = { ...errors.tasks[task.id], end: END_BEFORE_START_MESSAGE };
    }
  }
  return errors;
};

export const buildPastDay = (day: DayRecord, draft: DayDraft, projects: Project[]): DayRecord => ({
  ...day,
  ...buildDayUpdate(day, draft, projects),
  id: Date.now().toString(),
  notes: draft.notes.trim() || undefined,
});
