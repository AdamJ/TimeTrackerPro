import type { PlannedTaskStatus } from "@/contexts/TimeTrackingContext";

/** Board tasks' statuses in column order. */
export const PLANNED_TASK_STATUSES: PlannedTaskStatus[] = ["todo", "in_progress", "blocked", "done"];

export const PLANNED_TASK_STATUS_LABELS: Record<PlannedTaskStatus, string> = {
  todo: "To Do",
  in_progress: "In Progress",
  blocked: "Blocked",
  done: "Done",
};
