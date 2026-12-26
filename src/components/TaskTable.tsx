import React, { useCallback, useMemo, useRef, useState } from "react";
import { Pencil } from "lucide-react";
import { BulkEditTasksDialog } from "@/components/BulkEditTasksDialog";
import { PlannedTaskActions } from "@/components/PlannedTaskActions";
import { StatusSign } from "@/components/StatusSign";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { PlannedTask } from "@/contexts/TimeTrackingContext";
import { useIsMobile } from "@/hooks/use-mobile";
import { useTimeTracking } from "@/hooks/useTimeTracking";
import { PLANNED_TASK_STATUS_LABELS } from "@/utils/plannedTaskUtils";
import { formatDuration } from "@/utils/timeUtil";
import { cn } from "@/lib/util";

interface TaskTableProps {
  /** Tasks to list, already filtered and sorted. */
  tasks: PlannedTask[];
  emptyMessage: string;
  /** Done tasks left out by the "Show completed tasks" range. */
  hiddenDoneCount: number;
  onShowAllDone: () => void;
}

const EMPTY_VALUE = <span className="text-muted-foreground">None</span>;

// The clear area around the box makes a 44px target.
const CHECKBOX = "relative block size-5 rounded-[5px] after:absolute after:-inset-3 after:content-['']";
const HEAD = "font-semibold text-foreground";

/** Every task on the board in one list, with multi-select for bulk edits. */
export const TaskTable: React.FC<TaskTableProps> = ({
  tasks,
  emptyMessage,
  hiddenDoneCount,
  onShowAllDone,
}) => {
  const { categories, clients, isDayStarted, isDayStale } = useTimeTracking();
  const isMobile = useIsMobile();
  const [selectedIds, setSelectedIds] = useState<ReadonlySet<string>>(new Set());
  // The dialog keeps its tasks while it closes, so its text doesn't change
  // during the exit animation.
  const [bulkEdit, setBulkEdit] = useState<{ open: boolean; tasks: PlannedTask[] }>({ open: false, tasks: [] });

  // Only listed tasks count as selected, so a bulk edit never touches a task
  // that a filter has since hidden.
  const selectedTasks = useMemo(
    () => tasks.filter((t) => selectedIds.has(t.id)),
    [tasks, selectedIds],
  );
  const allSelected = tasks.length > 0 && selectedTasks.length === tasks.length;
  const selectAllState = allSelected ? true : selectedTasks.length > 0 ? "indeterminate" : false;

  const toggleTask = (id: string, selected: boolean) =>
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (selected) next.add(id);
      else next.delete(id);
      return next;
    });
  const clearSelection = useCallback(() => setSelectedIds(new Set()), []);
  // The bulk action buttons disappear with the selection, so keyboard focus
  // moves to "select all" instead of being lost with them.
  const selectAllRef = useRef<HTMLButtonElement>(null);
  const clearFromBulkActions = useCallback(() => {
    clearSelection();
    requestAnimationFrame(() => selectAllRef.current?.focus({ preventScroll: true }));
  }, [clearSelection]);
  const toggleAll = () =>
    allSelected ? clearSelection() : setSelectedIds(new Set(tasks.map((t) => t.id)));

  const clientLabel = (task: PlannedTask) =>
    task.client && clients.some((c) => c.name === task.client && c.archived)
      ? `${task.client} (archived)`
      : task.client;

  const renderCheckbox = (task: PlannedTask) => (
    <Checkbox
      checked={selectedIds.has(task.id)}
      onCheckedChange={(checked) => toggleTask(task.id, checked === true)}
      aria-label={`Select ${task.title}`}
      className={CHECKBOX}
    />
  );
  const renderTitle = (task: PlannedTask, openEdit: () => void) => (
    <div data-slot="task-title">
      <Button
        type="button"
        variant="link"
        className="h-auto justify-start whitespace-normal p-0 text-left text-[length:inherit] text-foreground"
        onClick={openEdit}
      >
        {task.title}
      </Button>
    </div>
  );
  const renderStatus = (task: PlannedTask) => (
    <span data-slot="task-status">
      <StatusSign status={task.status} />
      {PLANNED_TASK_STATUS_LABELS[task.status]}
    </span>
  );
  const renderCategory = (task: PlannedTask) => {
    const category = categories.find((c) => c.id === task.category);
    return (
      category && (
        <span data-slot="task-category">
          <span
            data-slot="blaze"
            aria-hidden="true"
            style={{ "--blaze": category.color } as React.CSSProperties}
          />
          {category.name}
        </span>
      )
    );
  };
  const renderSelectAll = () => (
    <Checkbox
      ref={selectAllRef}
      checked={selectAllState}
      onCheckedChange={toggleAll}
      disabled={tasks.length === 0}
      aria-label="Select all listed tasks"
      className={CHECKBOX}
    />
  );

  return (
    <>
      <div data-slot="task-sheet">
        <div
          role="group"
          aria-label="Bulk actions"
          data-slot="bulk-bar"
          data-selecting={selectedTasks.length > 0 || undefined}
        >
          {isMobile && renderSelectAll()}
          <p className="mr-auto tabular-nums" aria-live="polite">
            {selectedTasks.length > 0
              ? `${selectedTasks.length} of ${tasks.length} selected`
              : `${tasks.length} ${tasks.length === 1 ? "task" : "tasks"}`}
          </p>
          {selectedTasks.length > 0 && (
            <>
              <Button type="button" variant="ghost" className="h-11 px-3" onClick={clearFromBulkActions}>
                Clear
              </Button>
              <Button
                type="button"
                variant="secondary"
                className="h-11 px-3.5"
                onClick={() => setBulkEdit({ open: true, tasks: selectedTasks })}
              >
                <Pencil aria-hidden="true" />
                Edit {selectedTasks.length} {selectedTasks.length === 1 ? "task" : "tasks"}
              </Button>
            </>
          )}
        </div>

        {tasks.length === 0 ? (
          <p data-slot="board-empty" className="pb-5">{emptyMessage}</p>
        ) : isMobile ? (
          <ul aria-label="Tasks">
            {tasks.map((task) => (
              <PlannedTaskActions key={task.id} task={task} isDayStarted={isDayStarted} isDayStale={isDayStale}>
                {({ menu, openEdit }) => (
                  <li data-slot="task-row" data-selected={selectedIds.has(task.id) || undefined}>
                    {renderCheckbox(task)}
                    <div className="min-w-0 flex-1">
                      {renderTitle(task, openEdit)}
                      <div data-slot="task-meta">
                        {renderStatus(task)}
                        {renderCategory(task)}
                        {task.project && <span>{task.project}</span>}
                        {task.client && <span>{clientLabel(task)}</span>}
                      </div>
                    </div>
                    {menu}
                  </li>
                )}
              </PlannedTaskActions>
            ))}
          </ul>
        ) : (
          <Table aria-label="Tasks" data-slot="task-table">
            <TableHeader className="[&_tr]:border-b-2">
              <TableRow className="hover:bg-transparent">
                <TableHead scope="col">{renderSelectAll()}</TableHead>
                <TableHead scope="col" className={HEAD}>Task</TableHead>
                <TableHead scope="col" className={HEAD}>Status</TableHead>
                <TableHead scope="col" className={HEAD}>Project and client</TableHead>
                <TableHead scope="col" className={HEAD}>Category</TableHead>
                <TableHead scope="col" className={cn(HEAD, "text-right")}>Time</TableHead>
                <TableHead scope="col"><span className="sr-only">Actions</span></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {tasks.map((task) => (
                <PlannedTaskActions key={task.id} task={task} isDayStarted={isDayStarted} isDayStale={isDayStale}>
                  {({ menu, openEdit }) => (
                    <TableRow className="border-0" data-state={selectedIds.has(task.id) ? "selected" : undefined}>
                      <TableCell>{renderCheckbox(task)}</TableCell>
                      <TableCell className="min-w-48">
                        {renderTitle(task, openEdit)}
                        {/* Stands in for the Category column when the table is narrow. */}
                        <div data-slot="task-category-inline">{renderCategory(task)}</div>
                        {/* And for Project and client when it is narrower still. */}
                        <div data-slot="task-project-inline">
                          {[task.project, task.client && clientLabel(task)].filter(Boolean).join(", ")}
                        </div>
                      </TableCell>
                      <TableCell>{renderStatus(task)}</TableCell>
                      <TableCell>
                        {task.project}
                        {task.client && (
                          <span data-slot="task-client" data-stacked>{clientLabel(task)}</span>
                        )}
                        {!task.project && !task.client && EMPTY_VALUE}
                      </TableCell>
                      <TableCell>{renderCategory(task) || EMPTY_VALUE}</TableCell>
                      <TableCell className="whitespace-nowrap text-right tabular-nums">
                        {task.timeSpent > 0
                          ? <span className="font-semibold">{formatDuration(task.timeSpent)}</span>
                          : EMPTY_VALUE}
                      </TableCell>
                      <TableCell>{menu}</TableCell>
                    </TableRow>
                  )}
                </PlannedTaskActions>
              ))}
            </TableBody>
          </Table>
        )}
      </div>

      {hiddenDoneCount > 0 && (
        <Button type="button" variant="ghost" className="mt-4 h-11 w-full" onClick={onShowAllDone}>
          Show {hiddenDoneCount} hidden done {hiddenDoneCount === 1 ? "task" : "tasks"}
        </Button>
      )}

      <BulkEditTasksDialog
        tasks={bulkEdit.tasks}
        isOpen={bulkEdit.open}
        onClose={() => setBulkEdit((prev) => ({ ...prev, open: false }))}
        onApplied={clearFromBulkActions}
      />
    </>
  );
};
