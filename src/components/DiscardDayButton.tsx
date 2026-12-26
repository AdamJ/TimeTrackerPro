import React from "react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/util";
import { countTasks } from "@/utils/archiveUtils";
import { formatDuration } from "@/utils/timeUtil";

interface DiscardDayButtonProps {
  taskCount: number;
  trackedMs: number;
  onDiscard: () => void;
  className?: string;
}

/** Discarding a day can't be undone, so it asks first, unless the day has no tasks to lose. */
export const DiscardDayButton: React.FC<DiscardDayButtonProps> = ({
  taskCount,
  trackedMs,
  onDiscard,
  className,
}) => {
  const button = (
    <Button
      variant="outline"
      onClick={taskCount === 0 ? onDiscard : undefined}
      className={cn("border-destructive text-destructive hover:bg-destructive/10 hover:text-destructive", className)}
    >
      Discard day
    </Button>
  );
  if (taskCount === 0) return button;

  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>{button}</AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Discard this day?</AlertDialogTitle>
          <AlertDialogDescription>
            This deletes {countTasks(taskCount)} and {formatDuration(trackedMs)} of tracked time. You can't undo it.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Keep the day</AlertDialogCancel>
          <AlertDialogAction variant="destructive" onClick={onDiscard}>
            Discard day
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
};
