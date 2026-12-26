import React, { useEffect, useMemo, useState } from "react";
import { Link2, Link2Off, Pencil, Plus } from "lucide-react";
import { TaskCounts } from "@/components/InitiativeList";
import { InitiativeTrail } from "@/components/InitiativeTrail";
import { PlannedTaskDialog } from "@/components/PlannedTaskDialog";
import { ReturnFocus } from "@/components/ReturnFocus";
import { StatusSign } from "@/components/StatusSign";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import type { Initiative, PlannedTask, PlannedTaskStatus } from "@/contexts/TimeTrackingContext";
import { getNeighborId, useNextFocus } from "@/hooks/useNextFocus";
import { useTimeTracking } from "@/hooks/useTimeTracking";
import { INITIATIVE_STATUS_LABELS } from "@/utils/initiativeUtils";
import { PLANNED_TASK_STATUS_LABELS } from "@/utils/plannedTaskUtils";
import {
  buildSessionIndex,
  formatDaysRemaining,
  formatDeadline,
  getInitiativeProgress,
  getLinkedTasks,
  getPlannedTaskSessions,
  getSuggestedInitiativeTasks,
  getWeeklyHours,
  resolveTaskInitiative,
  RISK_LABELS,
} from "@/utils/progressUtils";
import { getWeekStart } from "@/utils/reportUtils";
import { formatDuration } from "@/utils/timeUtil";

/** Done tasks listed before the rest fold behind a button. */
const DONE_SHOWN = 3;
const STATUS_ORDER: PlannedTaskStatus[] = ["in_progress", "todo", "blocked", "done"];
const ALL_TIME = { start: null, end: null };

interface InitiativeDetailDialogProps {
  initiative: Initiative | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Shows an Edit button when given. */
  onEdit?: (initiative: Initiative) => void;
}

/**
 * One place that defines what an initiative looks like: progress, hours, the
 * board tasks linked to it, and linking or unlinking tasks from its project.
 * Opened from the Initiatives page (list and timeline).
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
  const [isLinking, setIsLinking] = useState(false);
  const [showAllDone, setShowAllDone] = useState(false);
  const focusNext = useNextFocus();
  useEffect(() => {
    setIsLinking(false);
    setShowAllDone(false);
    setAnnouncement("");
  }, [initiative?.id, open]);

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

  const now = new Date();
  const thisWeek = getWeekStart(now);
  const lastWeek = getWeekStart(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 7));
  const hoursIn = (week: Date) => weeks.find((w) => w.weekStart.getTime() === week.getTime())?.ms ?? 0;
  const figures = [
    ["All time", row.msTotal],
    ["This week", hoursIn(thisWeek)],
    ["Last week", hoursIn(lastWeek)],
  ] as const;

  const taskHours = (task: PlannedTask) =>
    getPlannedTaskSessions(task, index).reduce((sum, s) => sum + s.duration, 0);

  const linked = STATUS_ORDER.flatMap((status) => row.tasks.filter((t) => t.status === status));
  const hiddenDone = showAllDone ? 0 : Math.max(0, row.doneCount - DONE_SHOWN);
  const shown = linked.slice(0, linked.length - hiddenDone);
  const candidates = [...suggested, ...otherUnlinked];

  const link = (task: PlannedTask, position: number) => {
    updatePlannedTask(task.id, { initiativeId: initiative.id });
    setAnnouncement(`Linked "${task.title}".`);
    const neighbor = getNeighborId(candidates, position);
    focusNext(neighbor ? `link-${neighbor}` : "initiative-link");
  };
  const unlink = (task: PlannedTask, position: number) => {
    updatePlannedTask(task.id, { initiativeId: undefined });
    setAnnouncement(`Unlinked "${task.title}".`);
    const neighbor = getNeighborId(shown, position);
    focusNext(neighbor ? `unlink-${neighbor}` : "initiative-link");
  };

  const daysLeft = formatDaysRemaining(row);

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent
          data-title-bar=""
          className="gap-0 overflow-hidden p-0 md:flex md:max-h-[calc(100dvh-1.5rem)] md:max-w-[40rem] md:overflow-hidden md:p-0"
        >
          <ReturnFocus />
          <DialogHeader data-part="initiative" className="flex-row items-center justify-between gap-3 space-y-0 text-left">
            <div>
              <DialogTitle className="text-2xl leading-[1.2] tracking-normal">{initiative.name}</DialogTitle>
              <DialogDescription>
                {row.project?.name ?? "Unknown project"}, {INITIATIVE_STATUS_LABELS[initiative.status].toLowerCase()},{" "}
                {row.deadline ? `due ${formatDeadline(row)}` : "no deadline"}
                {daysLeft && `, ${daysLeft.toLowerCase()}`}
              </DialogDescription>
            </div>
            {onEdit && (
              <Button variant="outline" className="h-11 border px-3.5" onClick={() => onEdit(initiative)}>
                <Pencil aria-hidden="true" />
                <span className="sr-only md:not-sr-only">
                  Edit <span className="sr-only">initiative</span>
                </span>
              </Button>
            )}
          </DialogHeader>

          <div data-slot="initiative-detail">
            <div data-slot="initiative-progress">
              {row.risk && (
                <p data-slot="initiative-risk">
                  <StatusSign status="blocked" />
                  At risk: {RISK_LABELS[row.risk].toLowerCase()}
                </p>
              )}
              {initiative.goal && <p className="whitespace-pre-wrap">{initiative.goal}</p>}
              <div>
                <InitiativeTrail done={row.doneCount} blocked={row.blockedCount} total={row.totalCount} />
                <TaskCounts row={row} />
              </div>
              <dl aria-label="Time tracked">
                {figures.map(([label, ms]) => (
                  <div key={label}>
                    <dt>{label}</dt>
                    <dd>{formatDuration(ms)}</dd>
                  </div>
                ))}
              </dl>
            </div>

            <section aria-labelledby="initiative-tasks-heading">
              <div data-slot="initiative-tasks-bar">
                <h3 id="initiative-tasks-heading">Linked tasks</h3>
                <Button
                  id="initiative-link"
                  variant="ghost"
                  className="h-11 px-3"
                  aria-expanded={isLinking}
                  aria-controls="initiative-link-list"
                  onClick={() => setIsLinking((linking) => !linking)}
                >
                  <Link2 aria-hidden="true" />
                  <span>
                    Link <span className="sr-only">existing tasks</span>
                  </span>
                </Button>
                <Button variant="outline" className="h-11 border px-3.5" onClick={() => setAddOpen(true)}>
                  <Plus aria-hidden="true" />
                  Add task
                </Button>
              </div>

              {isLinking && (
                <section id="initiative-link-list" aria-label="Link existing tasks" data-slot="initiative-link-list">
                  {candidates.length === 0 ? (
                    <p>No unlinked open tasks in {row.project?.name ?? "this project"}.</p>
                  ) : (
                    <ul data-slot="ruled-list">
                      {candidates.map((task, i) => (
                        <li key={task.id} data-slot="ruled-row">
                          <StatusSign status={task.status} />
                          <div data-part="task">
                            <p data-part="title">{task.title}</p>
                            <p data-part="note">
                              {PLANNED_TASK_STATUS_LABELS[task.status]}
                              {i < suggested.length && ", suggested because you worked on it during this initiative"}
                            </p>
                          </div>
                          <Button
                            id={`link-${task.id}`}
                            variant="outline"
                            className="h-11 border px-3.5"
                            onClick={() => link(task, i)}
                          >
                            Link <span className="sr-only">{task.title}</span>
                          </Button>
                        </li>
                      ))}
                    </ul>
                  )}
                </section>
              )}

              {shown.length === 0 ? (
                <p data-slot="initiative-empty">No tasks linked yet. Add one, or link one from your board.</p>
              ) : (
                <ul data-slot="ruled-list" aria-label="Linked tasks">
                  {shown.map((task, i) => {
                    const ms = taskHours(task);
                    return (
                      <li key={task.id} data-slot="ruled-row">
                        <StatusSign status={task.status} />
                        <p data-part="title">
                          {task.title}
                          <span className="sr-only">, {PLANNED_TASK_STATUS_LABELS[task.status].toLowerCase()}</span>
                        </p>
                        {ms > 0 && <span data-part="hours">{formatDuration(ms)}</span>}
                        <Button
                          id={`unlink-${task.id}`}
                          variant="ghost"
                          size="icon"
                          className="size-11"
                          onClick={() => unlink(task, i)}
                          aria-label={`Unlink ${task.title}`}
                        >
                          <Link2Off aria-hidden="true" />
                        </Button>
                      </li>
                    );
                  })}
                </ul>
              )}
              {hiddenDone > 0 && (
                <button
                  type="button"
                  data-slot="initiative-more"
                  onClick={() => {
                    setShowAllDone(true);
                    focusNext(`unlink-${linked[shown.length].id}`);
                  }}
                >
                  Show {hiddenDone} more done {hiddenDone === 1 ? "task" : "tasks"}
                </button>
              )}
            </section>
            <p className="sr-only" aria-live="polite">{announcement}</p>
          </div>
        </DialogContent>
      </Dialog>

      <PlannedTaskDialog isOpen={addOpen} onClose={() => setAddOpen(false)} defaultInitiativeId={initiative.id} />
    </>
  );
};
