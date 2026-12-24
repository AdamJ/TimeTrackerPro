import { useState, useMemo, useCallback } from "react";
import { PageLayout } from "@/components/PageLayout";
import { KanbanBoard } from "@/components/KanbanBoard";
import { PlannedTaskDialog } from "@/components/PlannedTaskDialog";
import { Button } from "@/components/ui/button";
import { CirclePlay, Plus } from "lucide-react";
import { useTimeTracking } from "@/hooks/useTimeTracking";
import { toast } from "@/hooks/use-toast";

const TaskList = () => {
  const [showNewTaskSheet, setShowNewTaskSheet] = useState(false);
  const { plannedTasks, isDayStarted, tasks, startDay } = useTimeTracking();
  // An ended-but-unposted day (tasks present, not started) must be posted or
  // discarded from the Dashboard before a new one can begin.
  const canStartDay = !isDayStarted && tasks.length === 0;
  const openCount = plannedTasks.filter((t) => t.status !== "done").length;
  const inProgressCount = plannedTasks.filter((t) => t.status === "in_progress").length;
  const openNewTaskSheet = useCallback(() => setShowNewTaskSheet(true), []);
  const handleStartDay = useCallback(() => {
    startDay();
    toast({ title: "Day started" });
  }, [startDay]);
  const pageActions = useMemo(
    () => (
      <div className="flex items-center gap-2">
        {canStartDay && (
          <Button onClick={handleStartDay} variant="outline">
            <CirclePlay aria-hidden="true" />
            Start Day
          </Button>
        )}
        <Button onClick={openNewTaskSheet}>
          <Plus aria-hidden="true" />
          New Task
        </Button>
      </div>
    ),
    [canStartDay, handleStartDay, openNewTaskSheet]
  );
  return (
    <PageLayout
      title="Tasks"
      description={`${openCount} open, ${inProgressCount} in progress`}
      actions={pageActions}
    >
      <div className="max-w-7xl mx-auto pt-4 pb-6 px-4 md:p-6">
        <KanbanBoard />
      </div>
      <PlannedTaskDialog
        isOpen={showNewTaskSheet}
        onClose={() => setShowNewTaskSheet(false)}
      />
    </PageLayout>
  );
};

export default TaskList;
