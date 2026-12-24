import React, { useState } from "react";
import { MoreHorizontal, Pencil, Trash2 } from "lucide-react";
import type { Task } from "@/contexts/TimeTrackingContext";
import { useIsMobile } from "@/hooks/use-mobile";
import { useLongPressMenu } from "@/hooks/useLongPressMenu";
import { Button } from "@/components/ui/button";
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuSeparator,
  ContextMenuTrigger,
} from "@/components/ui/context-menu";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { DeleteConfirmationDialog } from "@/components/DeleteConfirmationDialog";
import { TaskEditDialog } from "@/components/TaskEditDialog";

interface TaskActionsProps {
  task: Task;
  onDelete: (taskId: string) => void;
  /** Lays out the task. Place `actions` where the visible buttons belong. */
  children: (actions: React.ReactNode) => React.ReactNode;
}

/**
 * Everything you can do to a task on the Dashboard, wrapped around its layout:
 * Edit and Delete buttons (one More menu on phones), the same two in a context
 * menu on right-click or long press, and the dialogs they open.
 */
export const TaskActions: React.FC<TaskActionsProps> = ({ task, onDelete, children }) => {
  const isMobile = useIsMobile();
  const [showEditDialog, setShowEditDialog] = useState(false);
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);
  const longPressHandlers = useLongPressMenu<HTMLDivElement>();

  const openEdit = () => setShowEditDialog(true);
  const openDelete = () => setShowDeleteDialog(true);

  const actions = isMobile ? (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" className="size-11" aria-label={`More actions for ${task.title}`}>
          <MoreHorizontal aria-hidden="true" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem onClick={openEdit}>
          <Pencil className="mr-2 size-4" />
          Edit Task
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem onClick={openDelete} variant="destructive">
          <Trash2 className="mr-2 size-4" />
          Delete Task
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  ) : (
    <>
      <Tooltip>
        <TooltipTrigger asChild>
          <Button
            variant="ghost"
            size="icon"
            className="size-11"
            aria-label={`Edit task: ${task.title}`}
            onClick={openEdit}
          >
            <Pencil aria-hidden="true" />
          </Button>
        </TooltipTrigger>
        <TooltipContent>Edit task</TooltipContent>
      </Tooltip>
      <Tooltip>
        <TooltipTrigger asChild>
          <Button
            variant="ghost"
            size="icon"
            className="size-11"
            aria-label={`Delete task: ${task.title}`}
            onClick={openDelete}
          >
            <Trash2 aria-hidden="true" />
          </Button>
        </TooltipTrigger>
        <TooltipContent>Delete task</TooltipContent>
      </Tooltip>
    </>
  );

  return (
    <>
      <ContextMenu>
        <ContextMenuTrigger asChild>
          <div {...longPressHandlers}>
            {children(<div data-slot="task-actions">{actions}</div>)}
          </div>
        </ContextMenuTrigger>
        <ContextMenuContent>
          <ContextMenuItem onClick={openEdit}>
            <Pencil className="mr-2 size-4" />
            Edit Task
          </ContextMenuItem>
          <ContextMenuSeparator />
          <ContextMenuItem onClick={openDelete} className="text-destructive focus:text-destructive">
            <Trash2 className="mr-2 size-4" />
            Delete Task
          </ContextMenuItem>
        </ContextMenuContent>
      </ContextMenu>

      <TaskEditDialog task={task} isOpen={showEditDialog} onClose={() => setShowEditDialog(false)} />
      <DeleteConfirmationDialog
        isOpen={showDeleteDialog}
        onClose={() => setShowDeleteDialog(false)}
        onConfirm={() => {
          onDelete(task.id);
          setShowDeleteDialog(false);
        }}
        taskTitle={task.title}
      />
    </>
  );
};
