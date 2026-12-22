import { useMemo } from "react";
import { useTimeTracking } from "@/hooks/useTimeTracking";
import {
  buildSessionIndex,
  compareByDeadline,
  getInitiativeProgress,
  getProgressSummary,
  type DateWindow,
  type InitiativeProgress,
  type ProgressSummary,
} from "@/utils/progressUtils";

const ALL_TIME: DateWindow = { start: null, end: null };

/**
 * Initiative rollups derived entirely from data the context already holds
 * (initiatives, planned tasks, archived days, and the open day). No reads.
 * `projectId` limits rows and totals to one project.
 */
export function useInitiativeProgress(
  range: DateWindow = ALL_TIME,
  projectId?: string
): { rows: InitiativeProgress[]; summary: ProgressSummary } {
  const { initiatives, plannedTasks, projects, archivedDays, tasks } = useTimeTracking();

  const index = useMemo(() => buildSessionIndex(archivedDays, tasks), [archivedDays, tasks]);

  return useMemo(() => {
    const today = new Date();
    const scoped = projectId
      ? initiatives.filter((i) => i.projectId === projectId)
      : initiatives;
    const rows = scoped
      .map((i) => getInitiativeProgress(i, plannedTasks, projects, index, range, today))
      .sort(compareByDeadline);
    const projectName = projectId ? projects.find((p) => p.id === projectId)?.name : undefined;
    const summary = getProgressSummary(rows, index, range, projectName);
    return { rows, summary };
  }, [initiatives, plannedTasks, projects, index, range, projectId]);
}
