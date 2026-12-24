import React, { useState, useEffect, useMemo, useCallback } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Form,
  FormField,
  FormItem,
  FormLabel,
  FormControl,
  FormMessage,
} from "@/components/ui/form";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Callout } from "@/components/ui/callout";
import { InfoCircledIcon } from "@radix-ui/react-icons";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { MarkdownDisplay } from "@/components/MarkdownDisplay";
import { ResponsiveSelect } from "@/components/ui/responsive-select";
import { TimePicker } from "@/components/ui/scroll-time-picker";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Calendar,
  Check,
  Clock,
  Save,
  Loader2,
  Trash2,
  Edit,
  AlertTriangle,
  RotateCcw,
  Plus,
  X,
} from "lucide-react";
import {
  elapsedMs,
  END_BEFORE_START_MESSAGE,
  isEndBeforeStart,
  formatDuration,
  formatDate,
  roundToNearest15Minutes,
  formatTimeForInput,
} from "@/utils/timeUtil";
import { DayRecord, Task } from "@/contexts/TimeTrackingContext";
import { useTimeTracking } from "@/hooks/useTimeTracking";
import { ArchivedTaskRow, type ArchivedTaskDraft } from "@/components/ArchivedTaskRow";
import { ReturnFocus } from "@/components/ReturnFocus";
import { useToast } from "@/hooks/use-toast";
import { useUndoableDelete } from "@/hooks/useUndoableDelete";

interface ArchiveEditDialogProps {
  day: DayRecord;
  isOpen: boolean;
  onClose: () => void;
}

// Helper functions
function formatDateForInput(date: Date): string {
  const year = date.getFullYear();
  const month = (date.getMonth() + 1).toString().padStart(2, "0");
  const day = date.getDate().toString().padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function formatTime12Hour(date: Date | undefined): string {
  if (!date) return "-";
  let hours = date.getHours();
  const minutes = date.getMinutes();
  const ampm = hours >= 12 ? "PM" : "AM";
  hours = hours % 12;
  hours = hours === 0 ? 12 : hours;
  return `${hours}:${minutes.toString().padStart(2, "0")} ${ampm}`;
}

const INVALID_TASK_TOAST = {
  title: "Not saved yet",
  description: "The open task needs a title, and an end time after its start time.",
  variant: "destructive",
} as const;

const dayFormSchema = z.object({
  date: z.string().min(1, "Date is required"),
  startTime: z
    .string()
    .regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Enter a valid time"),
  endTime: z
    .string()
    .regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Enter a valid time"),
  notes: z.string().optional(),
}).refine((values) => !isEndBeforeStart(values.startTime, values.endTime), {
  message: END_BEFORE_START_MESSAGE,
  path: ["endTime"],
});

type DayFormValues = z.infer<typeof dayFormSchema>;

export const ArchiveEditDialog: React.FC<ArchiveEditDialogProps> = ({
  day: initialDay,
  isOpen,
  onClose,
}) => {
  const {
    updateArchivedDay,
    deleteArchivedDay,
    restoreArchivedDay,
    restoreDeletedArchivedDay,
    categories,
    projects,
    isDayStarted,
    addTaskToArchivedDay,
  } = useTimeTracking();
  const { toast } = useToast();
  const { confirmDelete } = useUndoableDelete<DayRecord>();
  // The day as last saved. The `day` prop is what the dialog opened with, so it
  // goes out of date after a save; comparing against it kept calling saved
  // changes unsaved, and dropped tasks added since.
  const [day, setDay] = useState(initialDay);
  const [savedAt, setSavedAt] = useState<Date | null>(null);
  // What is typed in the open task row but not yet staged.
  const [taskDraft, setTaskDraft] = useState<ArchivedTaskDraft | null>(null);
  // What to do if the user agrees to lose their unsaved changes.
  const [pendingLeave, setPendingLeave] = useState<(() => void) | null>(null);
  const [isSummaryEditing, setIsSummaryEditing] = useState(false);
  const [expandedTaskId, setExpandedTaskId] = useState<string | null>(null);
  const [isAddingTask, setIsAddingTask] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [showRestoreDialog, setShowRestoreDialog] = useState(false);

  const [newTaskData, setNewTaskData] = useState({
    title: "",
    description: "",
    project: "none" as string,
    category: "none" as string,
  });
  const [newTaskTimes, setNewTaskTimes] = useState({
    startTime: "",
    endTime: "",
  });

  const dayForm = useForm<DayFormValues>({
    resolver: zodResolver(dayFormSchema),
    mode: "onBlur",
    defaultValues: { date: "", startTime: "", endTime: "", notes: "" },
  });
  const { isDirty: dayFormIsDirty } = dayForm.formState;
  // Reading `errors` subscribes this component to it, so an error raised while
  // the summary editor is collapsed is still there when the editor mounts.
  void dayForm.formState.errors;

  const [tasks, setTasks] = useState<Task[]>([]);

  // Finds the task whose endTime is latest — i.e. the last task worked in the
  // day — so its end time can be kept in sync with the day's rounded end time.
  const findLastTask = (taskList: Task[]): Task | undefined =>
    taskList.reduce<Task | undefined>((latest, t) => {
      if (!t.endTime) return latest;
      if (!latest || !latest.endTime || t.endTime > latest.endTime) return t;
      return latest;
    }, undefined);

  // Applies the same last-task-end-time rounding used for the day-form's own
  // end time, so both land on the same value. This is the resting baseline
  // tasks are compared against for dirty-checking — matching how dayForm's
  // reset() below makes the rounded day time the new baseline rather than
  // something that shows as an unsaved change on its own.
  const getRoundedTasks = (taskList: Task[]): Task[] => {
    const lastTask = findLastTask(taskList);
    return taskList.map((t) =>
      lastTask && t.id === lastTask.id && t.endTime
        ? { ...t, endTime: roundToNearest15Minutes(t.endTime) }
        : t,
    );
  };

  // Resets the form/tasks back to the saved day. Only the displayed/staged
  // last-task end time is rounded — its duration is left untouched (no
  // silent recompute).
  const resetFormState = (source: DayRecord) => {
    dayForm.reset({
      date: formatDateForInput(source.startTime),
      startTime: formatTimeForInput(source.startTime),
      endTime: formatTimeForInput(source.endTime),
      notes: source.notes || "",
    });
    setTasks(getRoundedTasks(source.tasks));
    setIsSummaryEditing(false);
    setExpandedTaskId(null);
    setShowDeleteConfirm(false);
    handleCancelNewTask();
  };

  // Initialize form data when dialog opens
  useEffect(() => {
    if (isOpen && initialDay) {
      setDay(initialDay);
      setSavedAt(null);
      resetFormState(initialDay);
    }
    // dayForm/resetFormState are stable across renders; only re-run when the dialog/day changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialDay, isOpen]);

  // Any staged edit — day form or task rows — enables Save Changes, regardless
  // of whether the day-summary editor was ever opened. Tasks are compared
  // against the rounded baseline (not the raw day.tasks) so the automatic
  // last-task rounding alone doesn't look like an unsaved change.
  // getRoundedTasks is redefined every render; depending on day.tasks alone
  // still recomputes exactly when the baseline actually changes.
  const roundedBaselineTasks = useMemo(
    () => getRoundedTasks(day.tasks),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [day.tasks],
  );

  const tasksChanged = useMemo(
    () => JSON.stringify(tasks) !== JSON.stringify(roundedBaselineTasks),
    [tasks, roundedBaselineTasks],
  );
  const hasChanges = dayFormIsDirty || tasksChanged || taskDraft !== null;
  const hasUnsavedInput =
    hasChanges ||
    (isAddingTask && Boolean(newTaskData.title.trim() || newTaskData.description.trim()));

  // Runs `leave` right away, or asks first when it would lose unsaved changes.
  const leaveWithCheck = (leave: () => void) => {
    if (isSaving) return;
    if (hasUnsavedInput) {
      setPendingLeave(() => leave);
    } else {
      leave();
    }
  };

  const parseTimeInput = (timeStr: string, baseDate: Date): Date => {
    if (!timeStr || !timeStr.includes(":")) {
      return baseDate;
    }

    const [hoursStr, minutesStr] = timeStr.split(":");
    const hours = parseInt(hoursStr, 10);
    const minutes = parseInt(minutesStr, 10);

    if (isNaN(hours) || isNaN(minutes)) {
      return baseDate;
    }

    const newDate = new Date(baseDate);
    newDate.setHours(hours, minutes, 0, 0);
    return newDate;
  };

  const calculateTotalDuration = (taskList: Task[]): number => {
    return taskList.reduce((total, task) => total + (task.duration || 0), 0);
  };

  const handleSaveDay = async (dayData: DayFormValues) => {
    if (taskDraft && !taskDraft.isValid) {
      toast(INVALID_TASK_TOAST);
      return;
    }
    // Text typed in the open task row counts, even without pressing its Save.
    const stagedTasks = taskDraft
      ? tasks.map((t) => (t.id === taskDraft.task.id ? taskDraft.task : t))
      : tasks;

    // Parse the new date from the input (same as StartDayDialog)
    const [year, month, dayOfMonth] = dayData.date.split("-").map(Number);
    const selectedDate = new Date(year, month - 1, dayOfMonth);

    // Create new start/end times with the selected date but original times
    const newStartTime = parseTimeInput(dayData.startTime, day.startTime);
    newStartTime.setFullYear(selectedDate.getFullYear());
    newStartTime.setMonth(selectedDate.getMonth());
    newStartTime.setDate(selectedDate.getDate());

    const newEndTime = parseTimeInput(dayData.endTime, day.endTime);
    newEndTime.setFullYear(selectedDate.getFullYear());
    newEndTime.setMonth(selectedDate.getMonth());
    newEndTime.setDate(selectedDate.getDate());

    // Re-stamp every task's date to match the day (a no-op for Y/M/D when the
    // date hasn't changed) and always send the full staged tasks array — the
    // currently-staged tasks include the last task's rounded end time, which
    // must persist together with the day even if only the day fields changed.
    const updatedTasks = stagedTasks.map((task) => {
      const newTaskStartTime = new Date(task.startTime);
      newTaskStartTime.setFullYear(selectedDate.getFullYear());
      newTaskStartTime.setMonth(selectedDate.getMonth());
      newTaskStartTime.setDate(selectedDate.getDate());

      const newTaskEndTime = task.endTime ? new Date(task.endTime) : undefined;
      if (newTaskEndTime) {
        newTaskEndTime.setFullYear(selectedDate.getFullYear());
        newTaskEndTime.setMonth(selectedDate.getMonth());
        newTaskEndTime.setDate(selectedDate.getDate());
      }

      return {
        ...task,
        startTime: newTaskStartTime,
        endTime: newTaskEndTime,
      };
    });

    const updatedDay: Partial<DayRecord> = {
      date: newStartTime.toDateString(),
      startTime: newStartTime,
      endTime: newEndTime,
      // An empty string, not undefined, which the services read as "unchanged".
      notes: dayData.notes ?? "",
      totalDuration: calculateTotalDuration(updatedTasks),
      tasks: updatedTasks,
    };

    setIsSaving(true);
    try {
      await updateArchivedDay(day.id, updatedDay);
      const savedDay = { ...day, ...updatedDay };
      setDay(savedDay);
      dayForm.reset(dayData);
      setTasks(getRoundedTasks(savedDay.tasks));
      setTaskDraft(null);
      setSavedAt(new Date());
      setIsSummaryEditing(false);
      setExpandedTaskId(null);
    } catch (error) {
      console.error("Failed to save archived day:", error);
      toast({
        title: "Save failed",
        description: "Failed to save changes. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handleDeleteDay = () => {
    deleteArchivedDay(day.id);
    confirmDelete(day, restoreDeletedArchivedDay, {
      title: "Archived day deleted",
      description: `"${formatDate(day.startTime)}" has been removed.`,
    });
    onClose();
  };

  const handleRestoreDay = () => leaveWithCheck(() => {
    if (isDayStarted) {
      setShowRestoreDialog(true);
    } else {
      restoreArchivedDay(day.id);
      onClose();
    }
  });

  const handleRestoreConfirm = () => {
    restoreArchivedDay(day.id);
    setShowRestoreDialog(false);
    onClose();
  };

  const handleTaskSave = useCallback(
    (updatedTask: Task) => {
      const updatedTasks = tasks.map((t) =>
        t.id === updatedTask.id ? updatedTask : t,
      );
      setTasks(updatedTasks);
      setExpandedTaskId(null);
    },
    [tasks],
  );

  const handleTaskDelete = useCallback(
    (taskId: string) => {
      const updatedTasks = tasks.filter((t) => t.id !== taskId);
      setTasks(updatedTasks);
    },
    [tasks],
  );

  const handleToggleExpand = useCallback(
    (id: string) => {
      // Opening another task keeps what was typed in this one.
      if (taskDraft && taskDraft.task.id !== id) {
        if (!taskDraft.isValid) {
          toast(INVALID_TASK_TOAST);
          return;
        }
        setTasks((prev) => prev.map((t) => (t.id === taskDraft.task.id ? taskDraft.task : t)));
      }
      setExpandedTaskId((cur) => (cur === id ? null : id));
    },
    [taskDraft, toast],
  );

  const newTaskEndBeforeStart = isEndBeforeStart(newTaskTimes.startTime, newTaskTimes.endTime);

  const handleAddTask = async () => {
    const selectedProject =
      newTaskData.project !== "none"
        ? projects.find((p) => p.id === newTaskData.project)
        : undefined;
    const selectedCategory =
      newTaskData.category !== "none"
        ? categories.find((c) => c.id === newTaskData.category)
        : undefined;

    const baseDate = day.startTime;
    const startTime = parseTimeInput(newTaskTimes.startTime, baseDate);
    const endTime = newTaskTimes.endTime
      ? parseTimeInput(newTaskTimes.endTime, baseDate)
      : undefined;

    const newTask: Task = {
      id: crypto.randomUUID(),
      title: newTaskData.title.trim(),
      description: newTaskData.description.trim() || undefined,
      project: selectedProject?.name || undefined,
      client: selectedProject?.client || undefined,
      category: selectedCategory?.id || undefined,
      startTime,
      endTime,
      duration: endTime
        ? elapsedMs(startTime, endTime)
        : undefined,
    };

    setIsSaving(true);
    try {
      await addTaskToArchivedDay(day.id, newTask);
      const savedTasks = [...day.tasks, newTask];
      setDay({ ...day, tasks: savedTasks });
      // Other edits stay unsaved, with the new task added to them.
      setTasks(hasChanges ? [...tasks, newTask] : getRoundedTasks(savedTasks));
      setSavedAt(new Date());
      handleCancelNewTask();
    } catch (error) {
      console.error("Failed to add task to archived day:", error);
      toast({
        title: "Task not added",
        description: "Failed to save the new task. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handleCancelNewTask = () => {
    setNewTaskData({ title: "", description: "", project: "none", category: "none" });
    setNewTaskTimes({ startTime: "", endTime: "" });
    setIsAddingTask(false);
  };

  const handleCancel = () => {
    resetFormState(day);
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && leaveWithCheck(onClose)}>
      <DialogContent
        className="md:max-w-[90dvw] md:max-h-[90dvh] md:overflow-y-auto"
      >
        <DialogHeader>
          <div className="flex items-center justify-between">
            <DialogTitle className="flex items-center space-x-2">
              <Calendar aria-hidden="true" className="w-5 h-5 text-primary" />
              <span>{formatDate(day.startTime)}</span>
            </DialogTitle>
          </div>
        </DialogHeader>

        {/* Disabled while saving, so nothing typed meanwhile is overwritten. */}
        <fieldset disabled={isSaving} className="min-w-0 space-y-6 overflow-x-hidden">
          <div className="flex flex-wrap justify-center sm:justify-end items-center gap-3 my-4">
            <p role="status" className="text-sm font-medium text-chart-2 max-sm:w-full max-sm:text-center">
              {savedAt && !hasChanges && (
                <span className="inline-flex items-center gap-1.5">
                  <Check aria-hidden="true" className="w-4 h-4" />
                  Saved {formatTime12Hour(savedAt)}
                </span>
              )}
            </p>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  onClick={handleRestoreDay}
                  variant="outline"
                  size="sm"
                  aria-label="Restore this day"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span className="sr-only md:not-sr-only md:ml-2">Restore</span>
                </Button>
              </TooltipTrigger>
              <TooltipContent>Restore this day</TooltipContent>
            </Tooltip>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  onClick={() => setShowDeleteConfirm(true)}
                  variant="destructive"
                  size="sm"
                  aria-label="Delete this day"
                  className="text-white"
                >
                  <Trash2 className="w-4 h-4" />
                  <span className="sr-only md:not-sr-only md:ml-2">Delete</span>
                </Button>
              </TooltipTrigger>
              <TooltipContent>Delete this day</TooltipContent>
            </Tooltip>
            <Button
              onClick={handleCancel}
              variant="outline"
              size="sm"
              disabled={!hasChanges}
            >
              Cancel
            </Button>
            <Button
              onClick={dayForm.handleSubmit(handleSaveDay, () =>
                // Surface the error message even if the summary editor is collapsed
                setIsSummaryEditing(true),
              )}
              size="sm"
              disabled={!hasChanges || isSaving}
            >
              {isSaving ? (
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              ) : (
                <Save className="w-4 h-4 mr-2" />
              )}
              {isSaving
                ? "Saving..."
                : hasChanges
                  ? "Save Changes"
                  : "No Changes"}
            </Button>
          </div>
          {(isSummaryEditing || expandedTaskId !== null) && (
            <Callout.Root size="1" variant="soft">
              <Callout.Icon>
                <InfoCircledIcon />
              </Callout.Icon>
              <Callout.Text>
                Only administrators can edit archived days. Changes will be
                saved immediately and cannot be undone, so please review your
                changes before saving.
              </Callout.Text>
            </Callout.Root>
          )}
          {hasChanges && (
            <Callout.Root size="1" variant="warning">
              <Callout.Icon>
                <InfoCircledIcon />
              </Callout.Icon>
              <Callout.Text>
                You have unsaved changes. Click "Save Changes" to persist
                them, or "Cancel" to discard.
              </Callout.Text>
            </Callout.Root>
          )}
          <Card className="mb-4">
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle className="text-lg">Summary of Day</CardTitle>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button
                      onClick={() => setIsSummaryEditing((prev) => !prev)}
                      variant="outline"
                      size="sm"
                      aria-label={
                        isSummaryEditing
                          ? "Close day summary editor"
                          : "Edit day summary"
                      }
                      aria-expanded={isSummaryEditing}
                      aria-controls="day-summary-editor-region"
                    >
                      <Edit className="w-3 h-3" />
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent>
                    {isSummaryEditing ? "Close" : "Edit day summary"}
                  </TooltipContent>
                </Tooltip>
              </div>
            </CardHeader>
            <CardContent id="day-summary-editor-region">
              {isSummaryEditing ? (
                <Form {...dayForm}>
                  <div className="space-y-4">
                    <FormField
                      control={dayForm.control}
                      name="date"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Date</FormLabel>
                          <FormControl>
                            <Input type="date" className="w-full" {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <div className="grid grid-cols-2 gap-4">
                      <FormField
                        control={dayForm.control}
                        name="startTime"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Start Time</FormLabel>
                            <FormControl>
                              <TimePicker
                                value={field.value}
                                onValueChange={field.onChange}
                                aria-label="Day start time"
                              />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      <FormField
                        control={dayForm.control}
                        name="endTime"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>End Time</FormLabel>
                            <FormControl>
                              <TimePicker
                                value={field.value}
                                onValueChange={field.onChange}
                                aria-label="Day end time"
                              />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                    </div>
                    <FormField
                      control={dayForm.control}
                      name="notes"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Notes</FormLabel>
                          <Tabs defaultValue="edit" className="w-full">
                            <TabsList className="grid w-full grid-cols-2">
                              <TabsTrigger value="edit">Edit</TabsTrigger>
                              <TabsTrigger value="preview">Preview</TabsTrigger>
                            </TabsList>
                            <TabsContent value="edit">
                              <FormControl>
                                <Textarea
                                  placeholder="Add notes about this day (optional, supports Markdown)"
                                  className="min-h-[80px] resize-none"
                                  {...field}
                                />
                              </FormControl>
                            </TabsContent>
                            <TabsContent value="preview">
                              <div className="w-full min-h-[80px] p-3 border rounded-md bg-background">
                                {field.value ? (
                                  <MarkdownDisplay content={field.value} />
                                ) : (
                                  <p className="text-sm text-muted-foreground">
                                    No notes to preview
                                  </p>
                                )}
                              </div>
                            </TabsContent>
                          </Tabs>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>
                </Form>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-y-4 gap-x-8 text-sm">
                  <div>
                    <span className="font-medium text-foreground">
                      Start Time:
                    </span>
                    <span className="ml-2 text-muted-foreground">
                      {formatTime12Hour(day.startTime)}
                    </span>
                  </div>
                  <div>
                    <span className="font-medium text-foreground">
                      End Time:
                    </span>
                    <span className="ml-2 text-muted-foreground">
                      {formatTime12Hour(day.endTime)}
                    </span>
                  </div>
                  <div>
                    <span className="font-medium text-foreground">
                      Total Duration:
                    </span>
                    <div className="flex items-center space-x-2 mt-1">
                      <Clock aria-hidden="true" className="w-4 h-4 text-chart-2" />
                      <span className="font-semibold text-foreground">
                        {formatDuration(calculateTotalDuration(tasks))}
                      </span>
                    </div>
                  </div>
                  <div>
                    <span className="font-medium text-foreground">Tasks:</span>
                    <span className="ml-2 text-muted-foreground">
                      {tasks.length} total
                    </span>
                  </div>
                  {day.notes && (
                    <div className="col-span-2">
                      <span className="font-medium text-foreground">
                        Notes:
                      </span>
                      <div className="mt-1 text-muted-foreground">
                        <MarkdownDisplay content={day.notes} />
                      </div>
                    </div>
                  )}
                </div>
              )}
            </CardContent>
          </Card>
          {/* Tasks Detail */}
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle className="text-lg">Tasks ({tasks.length})</CardTitle>
                <Button
                  onClick={() => {
                    if (!isAddingTask) {
                      const baseDate = day.startTime;
                      const startTimeStr = formatTimeForInput(baseDate);
                      const defaultEndTime = new Date(baseDate.getTime() + 3600000);
                      const endTimeStr = formatTimeForInput(defaultEndTime);
                      setNewTaskTimes({ startTime: startTimeStr, endTime: endTimeStr });
                    }
                    setIsAddingTask((prev) => !prev);
                  }}
                  variant="outline"
                  size="sm"
                >
                  {isAddingTask ? (
                    <X className="w-3 h-3 mr-1" />
                  ) : (
                    <Plus className="w-3 h-3 mr-1" />
                  )}
                  {isAddingTask ? "Cancel" : "Add Task"}
                </Button>
              </div>
            </CardHeader>
            <CardContent>
              <div className="overflow-x-auto">
                <Table aria-label={`Tasks for ${formatDate(day.startTime)}`}>
                  <TableHeader>
                    <TableRow>
                      <TableHead scope="col">Task</TableHead>
                      <TableHead scope="col">Category</TableHead>
                      <TableHead scope="col">Project/Client</TableHead>
                      <TableHead scope="col">Start Time</TableHead>
                      <TableHead scope="col">End Time</TableHead>
                      <TableHead scope="col">Duration</TableHead>
                      <TableHead scope="col">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {tasks.map((task) => (
                      <ArchivedTaskRow
                        key={task.id}
                        task={task}
                        isExpanded={expandedTaskId === task.id}
                        onToggleExpand={handleToggleExpand}
                        onSave={handleTaskSave}
                        onDelete={handleTaskDelete}
                        onDraftChange={setTaskDraft}
                        categories={categories}
                        projects={projects}
                      />
                    ))}
                    {isAddingTask && (
                      <TableRow>
                        <TableCell colSpan={7}>
                          <div className="space-y-4 py-2">
                            <div>
                              <Label htmlFor="new-task-title">
                                Task Title <span className="text-destructive">*</span>
                              </Label>
                              <Input
                                id="new-task-title"
                                value={newTaskData.title}
                                onChange={(e) =>
                                  setNewTaskData((prev) => ({ ...prev, title: e.target.value }))
                                }
                                placeholder="Enter task title"
                                autoFocus
                              />
                            </div>

                            <div>
                              <Label htmlFor="new-task-description">
                                Description
                              </Label>
                              <Tabs defaultValue="edit" className="w-full">
                                <TabsList className="grid w-full grid-cols-2">
                                  <TabsTrigger value="edit">Edit</TabsTrigger>
                                  <TabsTrigger value="preview">Preview</TabsTrigger>
                                </TabsList>
                                <TabsContent value="edit">
                                  <Textarea
                                    id="new-task-description"
                                    value={newTaskData.description}
                                    onChange={(e) =>
                                      setNewTaskData((prev) => ({
                                        ...prev,
                                        description: e.target.value,
                                      }))
                                    }
                                    placeholder="Enter task description (optional, supports Markdown)"
                                    className="min-h-[80px] resize-none"
                                  />
                                </TabsContent>
                                <TabsContent value="preview">
                                  <div className="w-full min-h-[80px] p-3 border rounded-md bg-background">
                                    {newTaskData.description ? (
                                      <MarkdownDisplay content={newTaskData.description} />
                                    ) : (
                                      <p className="text-sm text-muted-foreground">
                                        No description to preview
                                      </p>
                                    )}
                                  </div>
                                </TabsContent>
                              </Tabs>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                              <div>
                                <Label htmlFor="new-task-category">
                                  Category
                                </Label>
                                <ResponsiveSelect
                                  id="new-task-category"
                                  value={newTaskData.category}
                                  onValueChange={(value) =>
                                    setNewTaskData((prev) => ({ ...prev, category: value }))
                                  }
                                  placeholder="Select category"
                                  options={[
                                    { value: "none", label: "No category" },
                                    ...categories.map((c) => ({
                                      value: c.id,
                                      textLabel: c.name,
                                      label: (
                                        <div className="flex items-center space-x-2">
                                          <div
                                            className="w-3 h-3 rounded-full"
                                            style={{ backgroundColor: c.color }}
                                          />
                                          <span>{c.name}</span>
                                        </div>
                                      ),
                                    })),
                                  ]}
                                />
                              </div>

                              <div>
                                <Label htmlFor="new-task-project">
                                  Project
                                </Label>
                                <ResponsiveSelect
                                  id="new-task-project"
                                  value={newTaskData.project}
                                  onValueChange={(value) =>
                                    setNewTaskData((prev) => ({ ...prev, project: value }))
                                  }
                                  placeholder="Select project"
                                  options={[
                                    { value: "none", label: "No project" },
                                    ...projects.map((p) => ({
                                      value: p.id,
                                      textLabel: `${p.name} (${p.client})`,
                                      label: (
                                        <div className="flex flex-col">
                                          <span>{p.name}</span>
                                          <span className="text-sm text-muted-foreground">
                                            {p.client}
                                          </span>
                                        </div>
                                      ),
                                    })),
                                  ]}
                                />
                              </div>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                              <div>
                                <Label htmlFor="new-task-start-time">
                                  Start Time
                                </Label>
                                <TimePicker
                                  id="new-task-start-time"
                                  value={newTaskTimes.startTime}
                                  onValueChange={(value) =>
                                    setNewTaskTimes((prev) => ({ ...prev, startTime: value }))
                                  }
                                  aria-label="Task start time"
                                />
                              </div>

                              <div>
                                <Label htmlFor="new-task-end-time">
                                  End Time
                                </Label>
                                <TimePicker
                                  id="new-task-end-time"
                                  value={newTaskTimes.endTime}
                                  onValueChange={(value) =>
                                    setNewTaskTimes((prev) => ({ ...prev, endTime: value }))
                                  }
                                  aria-label="Task end time"
                                  aria-invalid={newTaskEndBeforeStart}
                                  aria-describedby={newTaskEndBeforeStart ? "new-task-end-error" : undefined}
                                />
                                {newTaskEndBeforeStart && (
                                  <p id="new-task-end-error" role="alert" className="mt-1 text-sm text-destructive">
                                    {END_BEFORE_START_MESSAGE}
                                  </p>
                                )}
                              </div>
                            </div>

                            <div className="flex justify-end space-x-2">
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={handleCancelNewTask}
                              >
                                Cancel
                              </Button>
                              <Button
                                onClick={handleAddTask}
                                disabled={!newTaskData.title.trim() || newTaskEndBeforeStart || isSaving}
                                variant="default"
                                size="sm"
                              >
                                {isSaving ? (
                                  <Loader2 className="w-3 h-3 mr-1 animate-spin" />
                                ) : null}
                                Add Task
                              </Button>
                            </div>
                          </div>
                        </TableCell>
                      </TableRow>
                    )}
                  </TableBody>
                </Table>
              </div>
            </CardContent>
          </Card>

          {/* Delete Confirmation */}
          {showDeleteConfirm && (
            <Card className="border-destructive/20 bg-destructive/5">
              <CardContent className="p-4">
                <div className="flex items-center space-x-3">
                  <AlertTriangle className="w-5 h-5 text-destructive" />
                  <div className="flex-1">
                    <h4 className="font-medium text-destructive">
                      Delete Archived Day
                    </h4>
                    <p className="text-sm text-destructive mt-1">
                      Are you sure you want to delete this archived day?
                      You'll have a few seconds to undo this from the
                      confirmation toast.
                    </p>
                  </div>
                  <div className="flex space-x-2">
                    <Button
                      onClick={handleDeleteDay}
                      size="sm"
                      variant="destructive"
                    >
                      Delete
                    </Button>
                    <Button
                      onClick={() => setShowDeleteConfirm(false)}
                      size="sm"
                      variant="outline"
                    >
                      Cancel
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          )}
        </fieldset>

        <AlertDialog
          open={pendingLeave !== null}
          onOpenChange={(open) => !open && setPendingLeave(null)}
        >
          <AlertDialogContent>
            <ReturnFocus />
            <AlertDialogHeader>
              <AlertDialogTitle>Discard unsaved changes?</AlertDialogTitle>
              <AlertDialogDescription>
                Your changes to {formatDate(day.startTime)} haven't been saved.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Keep editing</AlertDialogCancel>
              <AlertDialogAction onClick={() => pendingLeave?.()}>
                Discard changes
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>

        <AlertDialog
          open={showRestoreDialog}
          onOpenChange={setShowRestoreDialog}
        >
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Replace active day?</AlertDialogTitle>
              <AlertDialogDescription>
                You currently have an active day. Restoring to this archived day
                will replace your current work.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <AlertDialogAction onClick={handleRestoreConfirm}>
                Restore anyway
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </DialogContent>
    </Dialog>
  );
};
