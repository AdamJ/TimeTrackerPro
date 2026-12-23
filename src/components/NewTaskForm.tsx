import React, { useMemo, useState } from "react";
import { Label } from "@/components/ui/label";
import { ResponsiveSelect } from "@/components/ui/responsive-select";
import { resolveTaskInitiative } from "@/utils/progressUtils";
import { Button } from "@/components/ui/button";
import { Plus } from "lucide-react";
import { useIsMobile } from "@/hooks/use-mobile";
import { useTimeTracking } from "@/hooks/useTimeTracking";
import { useTaskTitleField } from "@/hooks/useTaskTitleField";
import { FormDialog } from "@/components/FormDialog";
import { NO_SELECTION, TaskFormFields } from "@/components/TaskFormFields";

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

const NEW_TASK = "new";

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
    pullPlannedTaskToDay,
    addPlannedTaskToDay,
  } = useTimeTracking();
  const [boardTaskId, setBoardTaskId] = useState(NEW_TASK);
  const titleField = useTaskTitleField();
  const [description, setDescription] = useState("");
  const [selectedProject, setSelectedProject] = useState(NO_SELECTION);
  const [selectedCategory, setSelectedCategory] = useState(NO_SELECTION);
  const [isOpen, setIsOpen] = useState(defaultOpen);

  // Open board tasks, in progress first, so time started here still counts
  // toward the task (and through it, its initiative).
  const boardTasks = useMemo(
    () =>
      plannedTasks
        .filter((t) => t.status !== "done")
        .sort(
          (a, b) =>
            Number(b.status === "in_progress") - Number(a.status === "in_progress") ||
            a.title.localeCompare(b.title)
        ),
    [plannedTasks]
  );
  // On a phone, focusing the title opens the keyboard, which scrolls the board
  // task picker above it out of sight before it can be noticed.
  const isMobile = useIsMobile();
  const showPickerFirst = isMobile && boardTasks.length > 0;
  const boardTask = boardTasks.find((t) => t.id === boardTaskId);
  const boardTaskInitiative = boardTask ? resolveTaskInitiative(boardTask, initiatives) : undefined;

  const resetForm = () => {
    setBoardTaskId(NEW_TASK);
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
          className="fixed bottom-[calc(5.5rem+env(safe-area-inset-bottom,0px))] md:bottom-6 right-4 md:right-6 w-16 h-16 rounded-full text-white text-md shadow-2xl hover:shadow-3xl transition-all duration-200 flex items-center justify-center z-50 hover:scale-110"
          aria-label="New Task"
        >
          <Plus style={{ fontSize: "1.5rem", width: "1.5rem", height: "1.5rem" }} />
        </Button>
      )}

      <FormDialog
        open={isOpen}
        onClose={handleCancel}
        title="Start New Task"
        description="Start the timer on a new task now."
        submitLabel="Start Task"
        onSubmit={handleSubmit}
        openWithoutFieldFocus={showPickerFirst}
      >
        {boardTasks.length > 0 && (
          <div className="space-y-1 mb-4">
            <Label htmlFor="new-task-board-task">From board task</Label>
            <ResponsiveSelect
              id="new-task-board-task"
              className="w-full"
              value={boardTaskId}
              onValueChange={setBoardTaskId}
              aria-describedby="new-task-board-task-help"
              options={[
                { value: NEW_TASK, label: "None (new task)" },
                ...boardTasks.map((t) => ({
                  value: t.id,
                  label: t.status === "in_progress" ? `${t.title} (In progress)` : t.title,
                })),
              ]}
            />
            <p id="new-task-board-task-help" className="text-xs text-muted-foreground">
              {boardTask
                ? `Starts the timer on this Task board task${
                    boardTaskInitiative ? `, counting toward "${boardTaskInitiative.name}"` : ""
                  }.`
                : "Optional. Pick a task from your board so this time counts toward it."}
            </p>
          </div>
        )}

        {boardTask ? (
          <dl className="space-y-2 text-sm rounded-md border p-3">
            <div>
              <dt className="text-xs text-muted-foreground">Task</dt>
              <dd className="font-medium">{boardTask.title}</dd>
            </div>
            {boardTask.project && (
              <div>
                <dt className="text-xs text-muted-foreground">Project</dt>
                <dd>{boardTask.project}</dd>
              </div>
            )}
            {boardTaskInitiative && (
              <div>
                <dt className="text-xs text-muted-foreground">Initiative</dt>
                <dd>{boardTaskInitiative.name}</dd>
              </div>
            )}
          </dl>
        ) : (
          <TaskFormFields
            idPrefix="new-task"
            titleField={titleField}
            titlePlaceholder="What are you working on?"
            autoFocusTitle={!showPickerFirst}
            description={description}
            onDescriptionChange={setDescription}
            descriptionPlaceholder="Optional details, links, checklist items..."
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
