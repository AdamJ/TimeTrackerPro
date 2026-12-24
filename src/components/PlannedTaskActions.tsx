import React, { useRef, useState } from "react";
import { CirclePlay, MoreHorizontal, MoveRight, Pencil, Play, PlusCircle, Trash2 } from "lucide-react";
import type { PlannedTask } from "@/contexts/TimeTrackingContext";
import { useTimeTracking } from "@/hooks/useTimeTracking";
import { useLongPressMenu } from "@/hooks/useLongPressMenu";
import { useUndoableDelete } from "@/hooks/useUndoableDelete";
import { Button } from "@/components/ui/button";
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuSeparator,
  ContextMenuSub,
  ContextMenuSubContent,
  ContextMenuSubTrigger,
  ContextMenuTrigger,
} from "@/components/ui/context-menu";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuPortal,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { DeleteConfirmationDialog } from "@/components/DeleteConfirmationDialog";
import { PlannedTaskDialog } from "@/components/PlannedTaskDialog";
import { PLANNED_TASK_STATUSES, PLANNED_TASK_STATUS_LABELS } from "@/utils/plannedTaskUtils";

interface PlannedTaskActionsProps {
  task: PlannedTask;
  isDayStarted: boolean;
  isDayStale: boolean;
  /** Lays out the task as one element, which also takes the right-click menu. */
  children: (parts: {
    /** The More button and its menu. */
    menu: React.ReactNode;
    /** The one-click way to work on the task now, if there is one. */
    quickAction: { label: string; run: () => void } | null;
    /** The timer is on this task. */
    isRunning: boolean;
    openEdit: () => void;
  }) => React.ReactElement;
}

const DROPDOWN = {
  Item: DropdownMenuItem,
  Separator: DropdownMenuSeparator,
  Sub: DropdownMenuSub,
  SubTrigger: DropdownMenuSubTrigger,
  SubContent: DropdownMenuSubContent,
  Portal: DropdownMenuPortal,
};
const CONTEXT = {
  Item: ContextMenuItem,
  Separator: ContextMenuSeparator,
  Sub: ContextMenuSub,
  SubTrigger: ContextMenuSubTrigger,
  SubContent: ContextMenuSubContent,
  Portal: React.Fragment,
};

/**
 * Everything you can do to a board task, wrapped around its layout: the More
 * menu, the same menu on right-click or long press, and the dialogs they open.
 */
export const PlannedTaskActions: React.FC<PlannedTaskActionsProps> = ({
  task,
  isDayStarted,
  isDayStale,
  children,
}) => {
  const {
    currentTask,
    deletePlannedTask,
    restoreDeletedPlannedTask,
    movePlannedTask,
    pullPlannedTaskToDay,
    addPlannedTaskToDay,
    startDayAndPullPlannedTask,
    tasks,
  } = useTimeTracking();
  const { confirmDelete } = useUndoableDelete<PlannedTask>();
  const longPressHandlers = useLongPressMenu<HTMLElement>();
  // Undefined until first opened, so a long list doesn't mount two dialogs per task.
  const [editOpen, setEditOpen] = useState<boolean>();
  const [deleteOpen, setDeleteOpen] = useState<boolean>();
  const openEdit = () => setEditOpen(true);

  // A dialog opened from a menu waits for the menu to close and give focus back
  // to its button. Otherwise the dialog would later return focus to a menu item that is gone.
  const afterMenuRef = useRef<(() => void) | null>(null);
  const handleMenuClosed = () => {
    afterMenuRef.current?.();
    afterMenuRef.current = null;
  };

  const inProgress = task.status === "in_progress";
  const isRunning =
    isDayStarted && !!currentTask && task.timeEntries.some((entry) => entry.taskId === currentTask.id);

  // At most one of these applies: the day is running, or it can be started from here.
  let dayAction: { quickLabel: string; menuLabel: string; icon: React.ReactNode; run: () => void } | null = null;
  if (task.status !== "done" && !isRunning) {
    if (isDayStarted && !isDayStale) {
      dayAction = inProgress
        ? {
          quickLabel: "Resume",
          menuLabel: "Add to Active Day",
          icon: <PlusCircle className="mr-2 size-4" />,
          run: () => addPlannedTaskToDay(task.id),
        }
        : {
          quickLabel: "Start",
          menuLabel: "Pull to Active Day",
          icon: <Play className="mr-2 size-4" />,
          run: () => pullPlannedTaskToDay(task.id),
        };
    } else if (!isDayStarted && tasks.length === 0) {
      // An ended day that isn't posted yet (it still has tasks) has to be dealt with first.
      dayAction = {
        quickLabel: inProgress ? "Resume" : "Start",
        menuLabel: inProgress ? "Start Day and Resume" : "Start Day and Pull",
        icon: <CirclePlay className="mr-2 size-4" />,
        run: () => startDayAndPullPlannedTask(task.id),
      };
    }
  }

  const renderItems = (Menu: typeof DROPDOWN | typeof CONTEXT) => (
    <>
      {dayAction && (
        <>
          <Menu.Item onClick={dayAction.run}>
            {dayAction.icon}
            {dayAction.menuLabel}
          </Menu.Item>
          <Menu.Separator />
        </>
      )}
      <Menu.Item onClick={() => (afterMenuRef.current = openEdit)}>
        <Pencil className="mr-2 size-4" />
        Edit Task
      </Menu.Item>
      <Menu.Sub>
        <Menu.SubTrigger>
          <MoveRight className="mr-2 size-4" />
          Move to
        </Menu.SubTrigger>
        <Menu.Portal>
          <Menu.SubContent>
            {PLANNED_TASK_STATUSES.filter((status) => status !== task.status).map((status) => (
              <Menu.Item key={status} onClick={() => movePlannedTask(task.id, status)}>
                {PLANNED_TASK_STATUS_LABELS[status]}
              </Menu.Item>
            ))}
          </Menu.SubContent>
        </Menu.Portal>
      </Menu.Sub>
      <Menu.Separator />
      <Menu.Item onClick={() => (afterMenuRef.current = () => setDeleteOpen(true))} variant="destructive">
        <Trash2 className="mr-2 size-4" />
        Delete Task
      </Menu.Item>
    </>
  );

  const menu = (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" className="size-11" aria-label={`More actions for ${task.title}`}>
          <MoreHorizontal aria-hidden="true" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" onCloseAutoFocus={handleMenuClosed}>{renderItems(DROPDOWN)}</DropdownMenuContent>
    </DropdownMenu>
  );

  return (
    <>
      <ContextMenu>
        <ContextMenuTrigger asChild {...longPressHandlers}>
          {children({
            menu,
            quickAction: dayAction && { label: dayAction.quickLabel, run: dayAction.run },
            isRunning,
            openEdit,
          })}
        </ContextMenuTrigger>
        <ContextMenuContent onCloseAutoFocus={handleMenuClosed}>{renderItems(CONTEXT)}</ContextMenuContent>
      </ContextMenu>

      {editOpen !== undefined && (
        <PlannedTaskDialog task={task} isOpen={editOpen} onClose={() => setEditOpen(false)} />
      )}
      {deleteOpen !== undefined && (
        <DeleteConfirmationDialog
          isOpen={deleteOpen}
          onClose={() => setDeleteOpen(false)}
          onConfirm={() => {
            deletePlannedTask(task.id);
            confirmDelete(task, restoreDeletedPlannedTask, {
              title: "Planned task deleted",
              description: `"${task.title}" has been removed.`,
            });
            setDeleteOpen(false);
          }}
          taskTitle={task.title}
        />
      )}
    </>
  );
};
