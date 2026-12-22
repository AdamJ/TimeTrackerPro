import { useTimeTracking } from "@/hooks/useTimeTracking";
import { DaySummary } from "@/components/DaySummary";
import { StartDayDialog } from "@/components/StartDayDialog";
import { StaleDayDialog } from "@/components/StaleDayDialog";
import { TaskItem } from "@/components/TaskItem";
import { NewTaskForm } from "@/components/NewTaskForm";
import { PlannedTaskPicker } from "@/components/PlannedTaskPicker";
import { Button } from "@/components/ui/button";
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  CirclePlay,
  CircleStop,
  ClipboardList,
  Info,
  FileCheck,
} from "lucide-react";
import { getDayStats, getTotalDayDuration, getCurrentTaskDuration } from "@/utils/calculationUtils";
import { useCurrentTime } from "@/hooks/useCurrentTime";
import { PageLayout } from "@/components/PageLayout";
import { TaskTrackingPanel } from "@/components/TaskTrackingPanel";
import { useState, useMemo, useEffect } from "react";
import { consumePendingMenuAction, addMenuActionListener } from "@/lib/electronMenuActions";
import { motion, AnimatePresence } from "motion/react";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { Popover, PopoverContent, PopoverHeader, PopoverTrigger, PopoverTitle } from "@/components/ui/popover";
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
import type { Task } from "@/contexts/TimeTrackingContext";

// Stable epoch constant — avoids creating new Date(0) on every render
const EPOCH = new Date(0);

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
    getTotalHoursForPeriod,
  } = useTimeTracking();
  const now = useCurrentTime();

  const [showStartDayDialog, setShowStartDayDialog] = useState(false);
  const [showAddTaskForm, setShowAddTaskForm] = useState(false);
  const [resumeCandidate, setResumeCandidate] = useState<Task | null>(null);

  useEffect(() => {
    if (consumePendingMenuAction("new-task")) {
      setShowAddTaskForm(true);
    }
    return addMenuActionListener("new-task", () => setShowAddTaskForm(true));
  }, []);

  const handleStartDay = () => {
    setShowStartDayDialog(true);
  };

  const handleStartDayWithDateTime = (startDateTime: Date) => {
    startDay(startDateTime);
  };

  const handleEndDay = () => {
    endDay();
  };

  const handlePostDay = () => {
    postDay();
  };

  const handleDiscardDay = () => {
    discardDay();
  };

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

  const totalHours = useMemo(
    () =>
      archivedDays.length > 0 ? getTotalHoursForPeriod(EPOCH, new Date()) : 0,
    [archivedDays, getTotalHoursForPeriod],
  );

  const { todoItems, projects, categories, clients } = useTimeTracking();

  const projectMap = useMemo(
    () => new Map(projects.map(p => [p.name, p])),
    [projects],
  );
  const categoryMap = useMemo(
    () => new Map(categories.map(c => [c.id, c])),
    [categories],
  );

  const { billableHours, nonBillableHours } = useMemo(() => {
    let billable = 0;
    let nonBillable = 0;
    archivedDays.forEach(day => {
      const stats = getDayStats(day, projectMap, categoryMap);
      billable += stats.billableHours;
      nonBillable += stats.nonBillableHours;
    });
    return { billableHours: billable, nonBillableHours: nonBillable };
  }, [archivedDays, projectMap, categoryMap]);

  const sortedDays = useMemo(
    () =>
      [...archivedDays].sort(
        (a, b) =>
          new Date(b.startTime).getTime() - new Date(a.startTime).getTime(),
      ),
    [archivedDays],
  );

  const activeTodos = todoItems.filter((item) => !item.completed);
  const completedTodos = todoItems.filter((item) => item.completed);
  const archivedClients = clients.filter((client) => client.archived);

  const pageActions = useMemo(
    () => (
      <Sheet>
        <SheetTrigger asChild>
          <Button variant="ghost" size="sm">
            <FileCheck className="w-4 h-4" />
            {/* <span className="hidden md:block">To-Do List</span> */}
          </Button>
        </SheetTrigger>
        <SheetContent>
          <SheetHeader>
            <SheetTitle>To-Do List</SheetTitle>
            <SheetDescription></SheetDescription>
          </SheetHeader>
          <TaskTrackingPanel />
        </SheetContent>
      </Sheet>
    ),
    []
  );

  // Show day summary if day has ended but not yet posted
  if (!isDayStarted && dayStartTime && tasks.length > 0) {
    return (
      <PageLayout>
        <div className="max-w-4xl mx-auto px-4 py-4 md:p-6 space-y-6">
          <DaySummary
            tasks={tasks}
            totalDuration={getTotalDayDuration(tasks, currentTask, now)}
            dayStartTime={dayStartTime}
            onPostDay={handlePostDay}
            onDiscardDay={handleDiscardDay}
          />
        </div>
      </PageLayout>
    );
  }

  return (
    <PageLayout
      title="Dashboard"
      actions={pageActions}
    >
      <div className="max-w-6xl mx-auto pt-4 pb-6 px-4 print:p-4 space-y-6">
        <StartDayDialog
          isOpen={showStartDayDialog && !isDayStale}
          onClose={() => setShowStartDayDialog(false)}
          onStartDay={handleStartDayWithDateTime}
        />
        <StaleDayDialog />
        
        {/* Stats */}
        {!isDayStarted && (
          <div className="hidden md:grid grid-cols-1 md:grid-cols-2 gap-4 lg:grid-cols-3 xl:grid-cols-4 print:hidden">
            <Card>
              <CardHeader>
                <CardDescription>Days Tracked</CardDescription>
                <CardTitle className="text-3xl font-semibold tabular-numbs">
                  {sortedDays.length}
                </CardTitle>
              </CardHeader>
            </Card>
            <Card>
              <CardHeader>
                <CardDescription>Total Hours</CardDescription>
                <CardTitle className="text-3xl font-semibold tabular-numbs">
                  {totalHours}h
                </CardTitle>
                <CardAction>
                  <Popover>
                    <PopoverTrigger asChild>
                      <Button variant="ghost">
                        <Info size={16} />
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent align="start">
                      <PopoverHeader>
                        <PopoverTitle>Total Hours</PopoverTitle>
                      </PopoverHeader>
                      <div className="px-4 pb-4 space-y-2 text-sm">
                        <div className="flex justify-between gap-8">
                          <span className="text-muted-foreground">Billable</span>
                          <span className="font-medium tabular-nums">{billableHours}h</span>
                        </div>
                        <div className="flex justify-between gap-8">
                          <span className="text-muted-foreground">Non-billable</span>
                          <span className="font-medium tabular-nums">{nonBillableHours}h</span>
                        </div>
                      </div>
                    </PopoverContent>
                  </Popover>
                </CardAction>
              </CardHeader>
            </Card>
            <Card>
              <CardHeader>
                <CardDescription>Projects</CardDescription>
                <CardTitle className="text-3xl font-semibold tabular-numbs">
                  {projects.length}
                </CardTitle>
              </CardHeader>
            </Card>
            <Card>
              <CardHeader>
                <CardDescription>
                  Clients
                </CardDescription>
                <CardTitle className="text-3xl font-semibold tabular-numbs">
                  {clients.length}
                </CardTitle>
                <CardAction>
                  <Popover>
                    <PopoverTrigger asChild>
                      <Button variant="ghost">
                        <Info size={16} />
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent align="start">
                      <PopoverHeader>
                        <PopoverTitle>Stats</PopoverTitle>
                      </PopoverHeader>
                      <div className="px-4 pb-4 space-y-2 text-sm">
                        <div className="flex justify-between gap-8">
                          <span className="text-muted-foreground">Archived</span>
                          <span className="font-medium tabular-nums">{archivedClients.length}</span>
                        </div>
                      </div>
                    </PopoverContent>
                  </Popover>
                </CardAction>
              </CardHeader>
            </Card>
            <Card>
              <CardHeader>
                <CardDescription>Categories</CardDescription>
                <CardTitle className="text-3xl font-semibold tabular-numbs">
                  {categories.length}
                </CardTitle>
              </CardHeader>
            </Card>
            <Card>
              <CardHeader>
                <CardDescription>To-Dos</CardDescription>
                <CardTitle className="text-3xl font-semibold tabular-numbs">
                  {activeTodos.length}
                </CardTitle>
                <CardAction>
                  <Popover>
                    <PopoverTrigger asChild>
                      <Button variant="ghost">
                        <Info size={16} />
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent align="start">
                      <PopoverHeader>
                        <PopoverTitle>To-Dos</PopoverTitle>
                      </PopoverHeader>
                      <div className="px-4 pb-4 space-y-2 text-sm">
                        <div className="flex justify-between gap-8">
                          <span className="text-muted-foreground">Total</span>
                          <span className="font-medium tabular-nums">{todoItems.length}</span>
                        </div>
                        <div className="flex justify-between gap-8">
                          <span className="text-muted-foreground">Completed</span>
                          <span className="font-medium tabular-nums">{completedTodos.length}</span>
                        </div>
                      </div>
                    </PopoverContent>
                  </Popover>
                </CardAction>
              </CardHeader>
            </Card>
          </div>
        )}

        {/* Two-column layout: main content + tracking panel */}
        <div>
          <div className="space-y-6">
            {!isDayStarted ? (
              <Card>
                <CardContent className="flex flex-col gap-2 items-center">
                  <p className="md:text-2xl font-semibold tabular-nums">Start Your Work Day</p>
                  <p className="hidden md:block py-4 text-foreground">
                    Click the button below to start tracking your work time for today.
                  </p>
                  <Button
                    onClick={handleStartDay}
                    variant="default"
                    className="md:w-1/2"
                    size="default"
                  >
                    <CirclePlay className="w-4 h-4" />
                    <span>Start Day</span>
                  </Button>
                </CardContent>
              </Card>
            ) : (
              <>
                <Card>
                  <CardHeader className="hidden sm:flex items-center justify-between">
                    <CardTitle>
                      <div className="flex items-center space-x-2">
                        <ClipboardList className="w-5 h-5" />
                        <span>Day In Progress</span>
                      </div>
                    </CardTitle>
                    <CardDescription>
                      {dayStartTime && (
                        <div className="text-foreground">
                          Started at {dayStartTime.toLocaleTimeString()}
                        </div>
                      )}
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    <Button
                      className="w-full"
                      onClick={() => setShowAddTaskForm(true)}
                      disabled={showAddTaskForm}
                    >
                      <ClipboardList className="w-4 h-4" />
                      Add Task
                    </Button>
                  </CardContent>
                </Card>

                {showAddTaskForm && (
                  <NewTaskForm
                    onSubmit={handleNewTask}
                    onCancel={() => setShowAddTaskForm(false)}
                    onPlannedTaskStarted={() => setShowAddTaskForm(false)}
                    defaultOpen={true}
                  />
                )}

                {tasks.length === 0 && !showAddTaskForm && <PlannedTaskPicker />}

                {tasks.length > 0 && (
                  <div className="space-y-3">
                    <AnimatePresence>
                      {tasks.map((task) => (
                        <motion.div
                          key={task.id}
                          layout
                          initial={{ opacity: 0, y: -8 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, height: 0, marginBottom: 0 }}
                          transition={{ duration: 0.18, ease: "easeOut" }}
                        >
                          <TaskItem
                            task={task}
                            isActive={currentTask?.id === task.id}
                            currentDuration={
                              currentTask?.id === task.id
                                ? getCurrentTaskDuration(currentTask, now)
                                : 0
                            }
                            onDelete={handleDeleteTask}
                          />
                        </motion.div>
                      ))}
                    </AnimatePresence>
                  </div>
                )}

              <Card>
                <CardContent className="flex flex-col gap-2 items-center">
                  <Button
                    variant="outline"
                    onClick={handleEndDay}
                    className="w-full font-bold bg-destructive/10 border-destructive text-destructive hover:bg-destructive/20 hover:text-destructive"
                  >
                    <CircleStop className="w-4 h-4" />
                    End Day
                  </Button>
                </CardContent>
              </Card>
              </>
            )}
          </div>
        </div>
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
