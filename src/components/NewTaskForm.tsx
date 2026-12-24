import React, { useMemo, useState } from "react";
import * as RadioGroup from "@radix-ui/react-radio-group";
import { resolveTaskInitiative } from "@/utils/progressUtils";
import { Button } from "@/components/ui/button";
import { Play, Plus } from "lucide-react";
import { useIsMobile } from "@/hooks/use-mobile";
import { useTimeTracking } from "@/hooks/useTimeTracking";
import { useTaskTitleField } from "@/hooks/useTaskTitleField";
import { BoardTaskPicker } from "@/components/BoardTaskPicker";
import { FormDialog } from "@/components/FormDialog";
import { NO_SELECTION, TaskFormFields } from "@/components/TaskFormFields";
import { NextStopMap } from "@/components/today/TrailMap";

interface NewTaskFormProps {
  onSubmit: (
    title: string,
    description?: string,
    project?: string,
    client?: string,
    category?: string
  ) => void;
  onCancel?: () => void;
  /** Called after the form starts the timer on an existing board task instead of a new one. */
  onPlannedTaskStarted?: () => void;
  defaultOpen?: boolean;
}

type TaskSource = "new" | "board";

/** Today's trail so far. Mounts with the dialog, so "now" is when the form opened. */
const FormCover: React.FC = () => {
  const { tasks } = useTimeTracking();
  const [now] = useState(() => new Date());
  return <NextStopMap starts={tasks.map((task) => task.startTime)} now={now} />;
};

export const NewTaskForm: React.FC<NewTaskFormProps> = ({
  onSubmit,
  onCancel,
  onPlannedTaskStarted,
  defaultOpen = false,
}) => {
  const {
    projects,
    categories,
    plannedTasks,
    initiatives,
    currentTask,
    pullPlannedTaskToDay,
    addPlannedTaskToDay,
  } = useTimeTracking();
  const [source, setSource] = useState<TaskSource>("new");
  const [hasSwitched, setHasSwitched] = useState(false);
  const [boardTaskId, setBoardTaskId] = useState("");
  const titleField = useTaskTitleField();
  const [description, setDescription] = useState("");
  const [selectedProject, setSelectedProject] = useState(NO_SELECTION);
  const [selectedCategory, setSelectedCategory] = useState(NO_SELECTION);
  const [isOpen, setIsOpen] = useState(defaultOpen);

  // Open board tasks, in progress first, so time started here still counts
  // toward the task (and through it, its initiative). The one being timed right
  // now is left out: starting it again would only split its time.
  const boardTasks = useMemo(
    () =>
      plannedTasks
        .filter((t) => t.status !== "done" && !t.timeEntries.some((e) => e.taskId === currentTask?.id))
        .sort(
          (a, b) =>
            Number(b.status === "in_progress") - Number(a.status === "in_progress") ||
            a.title.localeCompare(b.title)
        ),
    [plannedTasks, currentTask?.id]
  );
  // On a phone, focusing the title opens the keyboard, which scrolls the
  // switch above it out of sight before it can be noticed.
  const isMobile = useIsMobile();
  const showSwitchFirst = isMobile && boardTasks.length > 0;
  const boardTask =
    source === "board" ? boardTasks.find((t) => t.id === boardTaskId) ?? boardTasks[0] : undefined;

  const changeSource = (next: string) => {
    setSource(next as TaskSource);
    // From here on, focus stays on the switch instead of jumping to the title.
    setHasSwitched(true);
    // Leaving the title for the switch is not a mistake, so don't show it as one.
    titleField.reset(titleField.title);
  };

  const resetForm = () => {
    setSource("new");
    setHasSwitched(false);
    setBoardTaskId("");
    titleField.reset();
    setDescription("");
    setSelectedProject(NO_SELECTION);
    setSelectedCategory(NO_SELECTION);
  };

  const handleSubmit = () => {
    if (boardTask) {
      // Same as the board's Start/Resume: resume logs a new session on a task
      // already in progress; start also moves it to In Progress.
      if (boardTask.status === "in_progress") addPlannedTaskToDay(boardTask.id);
      else pullPlannedTaskToDay(boardTask.id);
      resetForm();
      setIsOpen(false);
      onPlannedTaskStarted?.();
      return;
    }
    if (!titleField.validate()) return;
    const project = projects.find((p) => p.id === selectedProject);
    const category = categories.find((c) => c.id === selectedCategory);
    onSubmit(
      titleField.title.trim(),
      description.trim() || undefined,
      project?.name,
      project?.client,
      category?.id
    );
    resetForm();
    setIsOpen(false);
  };

  const handleCancel = () => {
    setIsOpen(false);
    resetForm();
    onCancel?.();
  };

  return (
    <>
      {!isOpen && (
        <Button
          variant="default"
          onClick={() => setIsOpen(true)}
          className="fixed bottom-[calc(var(--mobile-nav-clearance)+env(safe-area-inset-bottom,0px))] md:bottom-6 right-4 md:right-6 w-16 h-16 rounded-full text-white text-md shadow-2xl hover:shadow-3xl transition-all duration-200 flex items-center justify-center z-50 hover:scale-110"
          aria-label="New Task"
        >
          <Plus style={{ fontSize: "1.5rem", width: "1.5rem", height: "1.5rem" }} />
        </Button>
      )}

      <FormDialog
        open={isOpen}
        onClose={handleCancel}
        title="Start new task"
        cover={<FormCover />}
        description={
          currentTask ? `This stops the timer on ${currentTask.title}.` : "Starts the timer now."
        }
        submitLabel="Start task"
        submitIcon={<Play aria-hidden="true" className="h-4 w-4" />}
        onSubmit={handleSubmit}
        openWithoutFieldFocus={showSwitchFirst}
      >
        {boardTasks.length > 0 && (
          <RadioGroup.Root
            data-slot="form-switch"
            aria-label="What to track"
            value={source}
            onValueChange={changeSource}
          >
            <RadioGroup.Item data-slot="form-switch-option" value="new">New task</RadioGroup.Item>
            <RadioGroup.Item data-slot="form-switch-option" value="board">From your board</RadioGroup.Item>
          </RadioGroup.Root>
        )}

        {boardTask ? (
          <BoardTaskPicker
            tasks={boardTasks}
            value={boardTask.id}
            onValueChange={setBoardTaskId}
            initiativeName={resolveTaskInitiative(boardTask, initiatives)?.name}
          />
        ) : (
          <TaskFormFields
            idPrefix="new-task"
            titleField={titleField}
            titlePlaceholder="What are you working on?"
            autoFocusTitle={!showSwitchFirst && !hasSwitched}
            description={description}
            onDescriptionChange={setDescription}
            descriptionPlaceholder="Details, links, or a checklist. Markdown works here."
            category={selectedCategory}
            onCategoryChange={setSelectedCategory}
            project={selectedProject}
            onProjectChange={setSelectedProject}
          />
        )}
      </FormDialog>
    </>
  );
};
