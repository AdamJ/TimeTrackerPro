import React, { useCallback, useMemo, useState } from "react";
import { Pencil, X } from "lucide-react";
import { BulkEditTasksDialog } from "@/components/BulkEditTasksDialog";
import { PlannedTaskDialog } from "@/components/PlannedTaskDialog";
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
import { formatDuration } from "@/utils/reportUtils";

interface TaskTableProps {
  /** Tasks to list, already filtered and sorted. */
  tasks: PlannedTask[];
  emptyMessage: string;
  /** Done tasks left out by the "Show completed tasks" range. */
  hiddenDoneCount: number;
  onShowAllDone: () => void;
}

const EMPTY_VALUE = <span className="text-muted-foreground">None</span>;

/** Every task on the board in one list, with multi-select for bulk edits. */
export const TaskTable: React.FC<TaskTableProps> = ({
  tasks,
  emptyMessage,
  hiddenDoneCount,
  onShowAllDone,
}) => {
  const { categories, clients } = useTimeTracking();
  const isMobile = useIsMobile();
  const [selectedIds, setSelectedIds] = useState<ReadonlySet<string>>(new Set());
  // The dialogs keep their tasks while they close, so their text doesn't change
  // during the exit animation.
  const [bulkEdit, setBulkEdit] = useState<{ open: boolean; tasks: PlannedTask[] }>({ open: false, tasks: [] });
  const [editing, setEditing] = useState<{ open: boolean; task?: PlannedTask }>({ open: false });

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
  const toggleAll = () =>
    allSelected ? clearSelection() : setSelectedIds(new Set(tasks.map((t) => t.id)));

  const categoryName = (task: PlannedTask) => categories.find((c) => c.id === task.category)?.name;
  const clientLabel = (task: PlannedTask) =>
    task.client && clients.some((c) => c.name === task.client && c.archived)
      ? `${task.client} (archived)`
      : task.client;

  const renderCheckbox = (task: PlannedTask) => (
    <Checkbox
      checked={selectedIds.has(task.id)}
      onCheckedChange={(checked) => toggleTask(task.id, checked === true)}
      aria-label={`Select ${task.title}`}
      className="block"
    />
  );
  const renderTitle = (task: PlannedTask) => (
    <Button
      type="button"
      variant="link"
      className="h-auto justify-start whitespace-normal p-0 text-left font-medium text-foreground"
      onClick={() => setEditing({ open: true, task })}
    >
      {task.title}
    </Button>
  );
  const renderSelectAll = () => (
    <Checkbox
      checked={selectAllState}
      onCheckedChange={toggleAll}
      disabled={tasks.length === 0}
      aria-label="Select all listed tasks"
      className="block"
    />
  );

  return (
    <div className="space-y-3">
      {/* Always shown, so selecting the first task doesn't push the rows down. */}
      <div
        role="group"
        aria-label="Bulk actions"
        className="sticky top-0 z-10 flex min-h-12 flex-wrap items-center gap-2 border-b bg-background py-2"
      >
        {isMobile && renderSelectAll()}
        <p className="mr-auto text-sm text-muted-foreground" aria-live="polite">
          {selectedTasks.length > 0
            ? `${selectedTasks.length} of ${tasks.length} selected`
            : `${tasks.length} ${tasks.length === 1 ? "task" : "tasks"}`}
        </p>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          disabled={selectedTasks.length === 0}
          onClick={clearSelection}
        >
          <X className="mr-1 h-3 w-3" aria-hidden="true" />
          Clear
        </Button>
        <Button
          type="button"
          size="sm"
          disabled={selectedTasks.length === 0}
          onClick={() => setBulkEdit({ open: true, tasks: selectedTasks })}
        >
          <Pencil className="mr-1 h-3 w-3" aria-hidden="true" />
          Edit<span className="sr-only sm:not-sr-only sm:ml-1">selected</span>
        </Button>
      </div>

      {tasks.length === 0 ? (
        <p className="py-8 text-center text-sm text-muted-foreground">{emptyMessage}</p>
      ) : isMobile ? (
        <ul className="divide-y rounded-md border" aria-label="Tasks">
          {tasks.map((task) => (
            <li key={task.id} className="flex items-center gap-3 p-3">
              {renderCheckbox(task)}
              <div className="min-w-0 flex-1 space-y-1">
                {renderTitle(task)}
                <p className="text-xs text-muted-foreground">
                  {[
                    PLANNED_TASK_STATUS_LABELS[task.status],
                    task.project,
                    clientLabel(task),
                    categoryName(task),
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <div className="rounded-md border">
          <Table aria-label="Tasks">
            <TableHeader>
              <TableRow>
                <TableHead scope="col" className="w-10">{renderSelectAll()}</TableHead>
                <TableHead scope="col">Task</TableHead>
                <TableHead scope="col">Status</TableHead>
                <TableHead scope="col">Project</TableHead>
                <TableHead scope="col">Client</TableHead>
                <TableHead scope="col">Category</TableHead>
                <TableHead scope="col" className="text-right">Time</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {tasks.map((task) => (
                <TableRow key={task.id} data-state={selectedIds.has(task.id) ? "selected" : undefined}>
                  <TableCell>{renderCheckbox(task)}</TableCell>
                  <TableCell className="min-w-48">{renderTitle(task)}</TableCell>
                  <TableCell className="whitespace-nowrap">{PLANNED_TASK_STATUS_LABELS[task.status]}</TableCell>
                  <TableCell>{task.project || EMPTY_VALUE}</TableCell>
                  <TableCell>{clientLabel(task) || EMPTY_VALUE}</TableCell>
                  <TableCell>{categoryName(task) || EMPTY_VALUE}</TableCell>
                  <TableCell className="whitespace-nowrap text-right tabular-nums">
                    {formatDuration(task.timeSpent)}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      {hiddenDoneCount > 0 && (
        <Button type="button" variant="ghost" size="sm" className="w-full" onClick={onShowAllDone}>
          Show {hiddenDoneCount} hidden done {hiddenDoneCount === 1 ? "task" : "tasks"}
        </Button>
      )}

      <BulkEditTasksDialog
        tasks={bulkEdit.tasks}
        isOpen={bulkEdit.open}
        onClose={() => setBulkEdit((prev) => ({ ...prev, open: false }))}
        onApplied={clearSelection}
      />
      <PlannedTaskDialog
        task={editing.task}
        isOpen={editing.open}
        onClose={() => setEditing((prev) => ({ ...prev, open: false }))}
      />
    </div>
  );
};
