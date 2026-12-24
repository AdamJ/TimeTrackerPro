import React, { useEffect, useMemo, useState } from "react";
import { Link2, Link2Off, Pencil, Plus } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress as ProgressBar } from "@/components/ui/progress";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { PlannedTaskDialog } from "@/components/PlannedTaskDialog";
import { ReturnFocus } from "@/components/ReturnFocus";
import type { Initiative, PlannedTask, PlannedTaskStatus } from "@/contexts/TimeTrackingContext";
import { useTimeTracking } from "@/hooks/useTimeTracking";
import { INITIATIVE_STATUS_LABELS } from "@/utils/initiativeUtils";
import { formatDuration } from "@/utils/timeUtil";
import {
  buildSessionIndex,
  formatDaysRemaining,
  formatDeadline,
  getInitiativeProgress,
  getLinkedTasks,
  getWeeklyHours,
  getPlannedTaskSessions,
  getSuggestedInitiativeTasks,
  resolveTaskInitiative,
  RISK_LABELS,
} from "@/utils/progressUtils";

const WEEKS_SHOWN = 8;

const formatWeekOf = (date: Date) =>
  date.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });

const STATUS_ORDER: PlannedTaskStatus[] = ["in_progress", "todo", "blocked", "done"];
const TASK_STATUS_LABELS: Record<PlannedTaskStatus, string> = {
  todo: "To Do",
  in_progress: "In Progress",
  blocked: "Blocked",
  done: "Done",
};
const ALL_TIME = { start: null, end: null };

interface InitiativeDetailDialogProps {
  initiative: Initiative | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Shown as "Edit initiative" when given. */
  onEdit?: (initiative: Initiative) => void;
}

/**
 * One place that defines what an initiative looks like: progress, hours, the
 * board tasks linked to it, and linking or unlinking tasks from its project.
 * Opened from the Initiatives page (table, cards, and timeline).
 */
export const InitiativeDetailDialog: React.FC<InitiativeDetailDialogProps> = ({
  initiative,
  open,
  onOpenChange,
  onEdit,
}) => {
  const { plannedTasks, projects, initiatives, archivedDays, tasks, updatePlannedTask } = useTimeTracking();
  const [addOpen, setAddOpen] = useState(false);
  const [announcement, setAnnouncement] = useState("");
  const [showAllWeeks, setShowAllWeeks] = useState(false);
  useEffect(() => setShowAllWeeks(false), [initiative?.id]);

  const index = useMemo(() => buildSessionIndex(archivedDays, tasks), [archivedDays, tasks]);

  const details = useMemo(() => {
    if (!initiative) return null;
    const row = getInitiativeProgress(initiative, plannedTasks, projects, index, ALL_TIME);
    const suggested = getSuggestedInitiativeTasks(initiative, plannedTasks, projects, index, initiatives);
    const suggestedIds = new Set(suggested.map((t) => t.id));
    const projectName = row.project?.name;
    const otherUnlinked = plannedTasks.filter(
      (t) =>
        projectName !== undefined &&
        t.project === projectName &&
        !suggestedIds.has(t.id) &&
        !resolveTaskInitiative(t, initiatives) &&
        t.status !== "done"
    );
    const weeks = getWeeklyHours(getLinkedTasks(initiative, plannedTasks), index);
    return { row, suggested, otherUnlinked, weeks };
  }, [initiative, plannedTasks, projects, initiatives, index]);

  if (!initiative || !details) return null;
  const { row, suggested, otherUnlinked, weeks } = details;
  const shownWeeks = showAllWeeks ? weeks : weeks.slice(0, WEEKS_SHOWN);
  const maxWeekMs = Math.max(0, ...weeks.map((w) => w.ms));

  const taskHours = (task: PlannedTask) =>
    getPlannedTaskSessions(task, index).reduce((sum, s) => sum + s.duration, 0);

  const link = (task: PlannedTask) => {
    updatePlannedTask(task.id, { initiativeId: initiative.id });
    setAnnouncement(`Linked "${task.title}".`);
  };
  const unlink = (task: PlannedTask) => {
    updatePlannedTask(task.id, { initiativeId: undefined });
    setAnnouncement(`Unlinked "${task.title}".`);
  };

  const daysLabel = formatDaysRemaining(row);
  const linkCandidates = [
    ...suggested.map((task) => ({ task, suggested: true })),
    ...otherUnlinked.map((task) => ({ task, suggested: false })),
  ];

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="md:max-h-[85dvh] md:max-w-2xl md:overflow-y-auto content-start">
          <ReturnFocus />
          <DialogHeader>
            <DialogTitle>{initiative.name}</DialogTitle>
            <DialogDescription>
              {row.project?.name ?? "Unknown project"} · {INITIATIVE_STATUS_LABELS[initiative.status]} ·{" "}
              {formatDeadline(row)}
              {daysLabel && ` (${daysLabel})`}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-6 pb-4">
            {row.risk && <Badge variant="destructive">At risk: {RISK_LABELS[row.risk]}</Badge>}
            {initiative.goal && <p className="text-sm whitespace-pre-wrap">{initiative.goal}</p>}

            <section aria-labelledby="initiative-progress-heading" className="space-y-2">
              <h3 id="initiative-progress-heading" className="text-sm font-semibold">Progress</h3>
              <div className="flex flex-wrap items-baseline justify-between gap-2 text-sm tabular-nums">
                <span>
                  {row.doneCount} of {row.totalCount} tasks done
                  {row.totalCount > 0 && <span className="text-muted-foreground"> ({row.percentDone}%)</span>}
                </span>
                <span>{formatDuration(row.msTotal)} tracked</span>
              </div>
              <ProgressBar
                value={row.percentDone}
                aria-label={`${initiative.name}: ${row.doneCount} of ${row.totalCount} tasks done`}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={row.percentDone}
                aria-valuetext={`${row.percentDone}%`}
                className="h-2"
              />
            </section>

            <section aria-labelledby="initiative-weeks-heading" className="space-y-2">
              <h3 id="initiative-weeks-heading" className="text-sm font-semibold">Hours by week</h3>
              {weeks.length === 0 ? (
                <p className="text-sm text-muted-foreground">No time tracked on linked tasks yet.</p>
              ) : (
                <>
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead scope="col">Week of</TableHead>
                        <TableHead scope="col" className="text-right">Hours</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {shownWeeks.map(({ weekStart, ms }) => (
                        <TableRow key={weekStart.getTime()}>
                          <TableCell className="py-1.5">{formatWeekOf(weekStart)}</TableCell>
                          <TableCell className="py-1.5">
                            <div className="flex items-center justify-end gap-2">
                              <div className="hidden h-2 w-24 rounded-full bg-muted sm:block" aria-hidden="true">
                                <div
                                  className="h-2 rounded-full bg-primary"
                                  style={{ width: `${maxWeekMs ? (ms / maxWeekMs) * 100 : 0}%` }}
                                />
                              </div>
                              <span className="w-16 text-right tabular-nums">{formatDuration(ms)}</span>
                            </div>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                  {weeks.length > WEEKS_SHOWN && (
                    <Button
                      variant="link"
                      size="sm"
                      className="h-auto p-0"
                      aria-expanded={showAllWeeks}
                      onClick={() => setShowAllWeeks((v) => !v)}
                    >
                      {showAllWeeks ? "Show recent weeks only" : `Show all ${weeks.length} weeks`}
                    </Button>
                  )}
                </>
              )}
            </section>

            <section aria-labelledby="initiative-tasks-heading" className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <h3 id="initiative-tasks-heading" className="text-sm font-semibold">Linked tasks</h3>
                <Button size="sm" variant="outline" onClick={() => setAddOpen(true)}>
                  <Plus className="w-4 h-4 mr-1" aria-hidden="true" />
                  Add task
                </Button>
              </div>
              {row.tasks.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  No tasks linked yet. Add one, or link existing tasks below.
                </p>
              ) : (
                STATUS_ORDER.map((status) => {
                  const group = row.tasks.filter((t) => t.status === status);
                  if (group.length === 0) return null;
                  return (
                    <div key={status} className="space-y-1">
                      <h4 className="text-xs font-medium text-muted-foreground">
                        {TASK_STATUS_LABELS[status]} ({group.length})
                      </h4>
                      <ul className="divide-y rounded-md border">
                        {group.map((task) => (
                          <li key={task.id} className="flex items-center justify-between gap-2 px-3 py-1.5">
                            <span className="min-w-0 truncate text-sm">{task.title}</span>
                            <span className="flex shrink-0 items-center gap-1">
                              <span className="text-xs text-muted-foreground tabular-nums">
                                {formatDuration(taskHours(task))}
                              </span>
                              <Button
                                size="sm"
                                variant="ghost"
                                onClick={() => unlink(task)}
                                aria-label={`Unlink ${task.title}`}
                              >
                                <Link2Off className="w-4 h-4" aria-hidden="true" />
                              </Button>
                            </span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  );
                })
              )}
            </section>

            <section aria-labelledby="initiative-link-heading" className="space-y-2">
              <h3 id="initiative-link-heading" className="text-sm font-semibold">Link existing tasks</h3>
              {linkCandidates.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  No unlinked open tasks in {row.project?.name ?? "this project"}.
                </p>
              ) : (
                <ul className="divide-y rounded-md border">
                  {linkCandidates.map(({ task, suggested: isSuggested }) => (
                    <li key={task.id} className="flex items-center justify-between gap-2 px-3 py-1.5">
                      <span className="min-w-0 text-sm">
                        <span className="block truncate">{task.title}</span>
                        <span className="text-xs text-muted-foreground">
                          {TASK_STATUS_LABELS[task.status]}
                          {isSuggested && " · Suggested: worked on during this initiative"}
                        </span>
                      </span>
                      <Button size="sm" variant="outline" onClick={() => link(task)} aria-label={`Link ${task.title}`}>
                        <Link2 className="w-4 h-4 sm:mr-1" aria-hidden="true" />
                        <span className="sr-only sm:not-sr-only">Link</span>
                      </Button>
                    </li>
                  ))}
                </ul>
              )}
            </section>
            <p className="sr-only" aria-live="polite">{announcement}</p>
          </div>

          <DialogFooter className="gap-2">
            {onEdit && (
              <Button variant="outline" onClick={() => onEdit(initiative)}>
                <Pencil className="w-4 h-4 mr-1" aria-hidden="true" />
                Edit initiative
              </Button>
            )}
            <Button onClick={() => onOpenChange(false)}>Done</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <PlannedTaskDialog
        isOpen={addOpen}
        onClose={() => setAddOpen(false)}
        defaultInitiativeId={initiative.id}
      />
    </>
  );
};
