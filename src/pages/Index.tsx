import { useTimeTracking } from "@/hooks/useTimeTracking";
import { DiscardDayButton } from "@/components/DiscardDayButton";
import { StartDayDialog } from "@/components/StartDayDialog";
import { StaleDayDialog } from "@/components/StaleDayDialog";
import { BoardTasks } from "@/components/today/BoardTasks";
import { DayDoneCover } from "@/components/today/DayDoneCover";
import { StartDayCard } from "@/components/today/StartDayCard";
import { TodayCard } from "@/components/today/TodayCard";
import { NewTaskForm } from "@/components/NewTaskForm";
import { Button } from "@/components/ui/button";
import { Archive, CircleStop, ListChecks, Plus } from "lucide-react";
import { getTotalDayDuration } from "@/utils/calculationUtils";
import { getWeekStart } from "@/utils/reportUtils";
import { formatDuration, splitClockTime } from "@/utils/timeUtil";
import { useIsMobile } from "@/hooks/use-mobile";
import { useCurrentTime } from "@/hooks/useCurrentTime";
import { PageLayout } from "@/components/PageLayout";
import { TaskTrackingPanel } from "@/components/TaskTrackingPanel";
import { useState, useMemo, useEffect } from "react";
import { consumePendingMenuAction, addMenuActionListener } from "@/lib/electronMenuActions";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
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
import type { DayRecord, Task } from "@/contexts/TimeTrackingContext";

const DAY_HEADING = new Intl.DateTimeFormat("en-US", { weekday: "long", month: "long", day: "numeric" });
const DAY_HEADING_SHORT = new Intl.DateTimeFormat("en-US", { weekday: "long", month: "short", day: "numeric" });

const TimeTrackerContent = () => {
  const {
    isDayStarted,
    isDayStale,
    dayStartTime,
    currentTask,
    tasks,
    archivedDays,
    startDay,
    endDay,
    discardDay,
    postDay,
    deleteTask,
    reopenTask,
    startNewTask,
    todoItems,
  } = useTimeTracking();
  const now = useCurrentTime();
  const isMobile = useIsMobile();

  const [showStartDayDialog, setShowStartDayDialog] = useState(false);
  const [showAddTaskForm, setShowAddTaskForm] = useState(false);
  const [resumeCandidate, setResumeCandidate] = useState<Task | null>(null);

  useEffect(() => {
    if (consumePendingMenuAction("new-task")) {
      setShowAddTaskForm(true);
    }
    return addMenuActionListener("new-task", () => setShowAddTaskForm(true));
  }, []);

  const handleDeleteTask = (taskId: string) => {
    const wasActive = currentTask?.id === taskId;
    const remaining = tasks.filter(t => t.id !== taskId);
    deleteTask(taskId);
    if (wasActive && remaining.length > 0) {
      setResumeCandidate(remaining[remaining.length - 1]);
    }
  };

  const handleNewTask = (
    title: string,
    description?: string,
    project?: string,
    client?: string,
    category?: string,
  ) => {
    startNewTask(title, description, project, client, category);
    setShowAddTaskForm(false);
  };

  const lastDay = useMemo(
    () => archivedDays.reduce<DayRecord | undefined>((last, day) => (last && last.startTime >= day.startTime ? last : day), undefined),
    [archivedDays],
  );
  const activeTodoCount = todoItems.filter((item) => !item.completed).length;

  const pageActions = useMemo(
    () => (
      <Sheet>
        <SheetTrigger asChild>
          <Button variant="outline" className="h-11 border px-3.5">
            <ListChecks aria-hidden="true" />
            {isMobile || activeTodoCount === 0
              ? "To-do"
              : `${activeTodoCount} ${activeTodoCount === 1 ? "to-do" : "to-dos"}`}
          </Button>
        </SheetTrigger>
        <SheetContent
          data-slot="todo-sheet"
          className="flex flex-col gap-0 overflow-hidden border-l-2 p-0 pt-0 pb-0 sm:max-w-[27.5rem]"
          // Open without the keyboard on phones, so the whole list shows.
          onOpenAutoFocus={(e) => {
            if (!isMobile) return;
            e.preventDefault();
            document.getElementById("todo-panel")?.focus();
          }}
        >
          <SheetHeader data-slot="todo-header" className="flex-row items-center space-y-0 text-left">
            <SheetTitle className="text-2xl leading-[1.2] tracking-normal">To-do</SheetTitle>
            <SheetDescription className="sr-only">Things to do that aren't on your task board.</SheetDescription>
          </SheetHeader>
          <TaskTrackingPanel />
        </SheetContent>
      </Sheet>
    ),
    [isMobile, activeTodoCount]
  );

  // Kept the same between renders, like `pageActions`: the header re-renders this page whenever they change.
  const dayActions = useMemo(
    () => (
      <div className="flex gap-3 *:h-12 max-md:pr-1 max-md:*:last:flex-1">
        <DiscardDayButton
          taskCount={tasks.length}
          trackedMs={getTotalDayDuration(tasks, null, new Date())}
          onDiscard={discardDay}
        />
        <Button size="lg" onClick={() => void postDay()}>
          <Archive aria-hidden="true" />
          Post to Archive
        </Button>
      </div>
    ),
    [tasks, discardDay, postDay]
  );

  const heading = (date: Date) => (isMobile ? DAY_HEADING_SHORT : DAY_HEADING).format(date);

  if (!isDayStarted && dayStartTime && tasks.length > 0) {
    return (
      <PageLayout
        title="Day complete"
        description={DAY_HEADING.format(dayStartTime)}
        actions={isMobile ? undefined : dayActions}
      >
        <div className="max-w-6xl mx-auto pt-2 pb-6 px-4 md:px-6 space-y-3">
          {isMobile && dayActions}
          <TodayCard
            tasks={tasks}
            currentTask={null}
            now={now}
            onDelete={deleteTask}
            cover={<DayDoneCover tasks={tasks} dayStartTime={dayStartTime} />}
          />
        </div>
      </PageLayout>
    );
  }

  if (!isDayStarted) {
    const weekStart = getWeekStart(now);
    const weekMs = archivedDays
      .filter((day) => day.startTime >= weekStart)
      .reduce((total, day) => total + Math.max(0, day.totalDuration), 0);
    return (
      <PageLayout title={heading(now)} description={`${formatDuration(weekMs)} this week`} actions={pageActions}>
        <div className="max-w-6xl mx-auto pt-2 pb-6 px-4 md:px-6">
          <StartDayCard
            now={now}
            lastDay={lastDay}
            onStart={startDay}
            onChangeTime={() => setShowStartDayDialog(true)}
          />
          <StartDayDialog
            isOpen={showStartDayDialog}
            onClose={() => setShowStartDayDialog(false)}
            onStartDay={startDay}
          />
        </div>
      </PageLayout>
    );
  }

  const startedAt = splitClockTime(dayStartTime ?? now);

  return (
    <PageLayout title={heading(dayStartTime ?? now)} actions={pageActions}>
      <div className="max-w-6xl mx-auto pt-2 pb-6 px-4 md:px-6 print:p-4 space-y-6">
        <StaleDayDialog />
        <div className="flex flex-wrap items-end justify-between gap-4">
          {dayStartTime && (
            <div>
              <h2 className="sr-only">Today</h2>
              <p className="text-muted-foreground tabular-nums">
                <strong className="font-bold">
                  {formatDuration(getTotalDayDuration(tasks, currentTask, now))}
                </strong>{" "}
                today, started at {startedAt.time} {startedAt.period}
              </p>
            </div>
          )}
          <div className="flex w-full gap-3 print:hidden *:flex-1 *:px-4 sm:w-auto sm:*:flex-none sm:*:px-8">
            <Button
              variant="outline"
              size="lg"
              onClick={() => endDay()}
            >
              <CircleStop className="w-4 h-4" />
              End day
            </Button>
            <Button size="lg" onClick={() => setShowAddTaskForm(true)} disabled={showAddTaskForm}>
              <Plus className="w-4 h-4" />
              Add task
            </Button>
          </div>
        </div>

        {showAddTaskForm && (
          <NewTaskForm
            onSubmit={handleNewTask}
            onCancel={() => setShowAddTaskForm(false)}
            onPlannedTaskStarted={() => setShowAddTaskForm(false)}
            defaultOpen={true}
          />
        )}

        {tasks.length === 0 && !showAddTaskForm && (
          <div data-slot="today-card">
            <BoardTasks />
          </div>
        )}

        <TodayCard tasks={tasks} currentTask={currentTask} now={now} onDelete={handleDeleteTask} />
      </div>

      <AlertDialog open={resumeCandidate !== null} onOpenChange={(open) => !open && setResumeCandidate(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Resume previous task?</AlertDialogTitle>
            <AlertDialogDescription>
              The active task was deleted. Resume "{resumeCandidate?.title}" or start a new task?
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel onClick={() => setResumeCandidate(null)}>
              Start New Task
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                if (resumeCandidate) reopenTask(resumeCandidate.id);
                setResumeCandidate(null);
              }}
            >
              Resume "{resumeCandidate?.title}"
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </PageLayout>
  );
};

const Index = () => {
  return <TimeTrackerContent />;
};

export default Index;
