import React, { useState, useEffect } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ResponsiveSelect } from "@/components/ui/responsive-select";
import { PlannedTask, PlannedTaskStatus } from "@/contexts/TimeTrackingContext";
import { useTimeTracking } from "@/hooks/useTimeTracking";
import { useTaskTitleField } from "@/hooks/useTaskTitleField";
import { formatDuration } from "@/utils/timeUtil";
import { PLANNED_TASK_STATUS_LABELS } from "@/utils/plannedTaskUtils";
import { INITIATIVE_STATUS_LABELS, isClosedInitiativeStatus } from "@/utils/initiativeUtils";
import { FormDialog } from "@/components/FormDialog";
import { NO_SELECTION, TaskFormFields } from "@/components/TaskFormFields";

interface PlannedTaskDialogProps {
  task?: PlannedTask;
  isOpen: boolean;
  onClose: () => void;
  defaultStatus?: PlannedTaskStatus;
  /** New tasks only: start with this project selected (by id). */
  defaultProjectId?: string;
  /** New tasks only: start linked to this initiative (its project is selected too). */
  defaultInitiativeId?: string;
}

/** Create or edit a planned task (a card on the Task board). Same shell and fields as "Start New Task". */
export const PlannedTaskDialog: React.FC<PlannedTaskDialogProps> = ({
  task,
  isOpen,
  onClose,
  defaultStatus = "todo",
  defaultProjectId,
  defaultInitiativeId,
}) => {
  const { addPlannedTask, updatePlannedTask, projects, initiatives } = useTimeTracking();

  const titleField = useTaskTitleField();
  const [description, setDescription] = useState("");
  const [status, setStatus] = useState<PlannedTaskStatus>(defaultStatus);
  const [project, setProject] = useState(NO_SELECTION);
  const [category, setCategory] = useState(NO_SELECTION);
  const [initiative, setInitiative] = useState(NO_SELECTION);
  const [initiativeNotice, setInitiativeNotice] = useState("");
  const [hasChanges, setHasChanges] = useState(false);

  const isEditMode = !!task;
  const { reset: resetTitle } = titleField;

  // A saved link to an initiative that no longer exists reads as no initiative.
  function originalInitiativeOf(t: PlannedTask): string {
    return t.initiativeId && initiatives.some((i) => i.id === t.initiativeId)
      ? t.initiativeId
      : NO_SELECTION;
  }

  // Initiatives belong to one project, so the choice follows the project:
  // only that project's initiatives are offered, and changing the project
  // clears a link to another project's initiative (announced, not silent).
  const handleProjectChange = (nextProject: string) => {
    setProject(nextProject);
    if (initiative === NO_SELECTION) return;
    const current = initiatives.find((i) => i.id === initiative);
    if (!current || current.projectId !== nextProject) {
      setInitiative(NO_SELECTION);
      setInitiativeNotice(
        current ? `Initiative cleared: "${current.name}" belongs to another project.` : ""
      );
    }
  };

  const initiativeOptions = [
    { value: NO_SELECTION, label: "No initiative" },
    ...initiatives
      .filter((i) => i.projectId === project && (!isClosedInitiativeStatus(i.status) || i.id === initiative))
      .sort((a, b) => a.name.localeCompare(b.name))
      .map((i) => ({
        value: i.id,
        label: isClosedInitiativeStatus(i.status) ? `${i.name} (${INITIATIVE_STATUS_LABELS[i.status]})` : i.name,
      })),
  ];

  useEffect(() => {
    if (isOpen) {
      if (task) {
        resetTitle(task.title);
        setDescription(task.description ?? "");
        setStatus(task.status);
        setProject(projects.find((p) => p.name === task.project)?.id ?? NO_SELECTION);
        setCategory(task.category ?? NO_SELECTION);
        setInitiative(originalInitiativeOf(task));
      } else {
        const presetInitiative = initiatives.find((i) => i.id === defaultInitiativeId);
        resetTitle();
        setDescription("");
        setStatus(defaultStatus);
        setProject(presetInitiative?.projectId ?? defaultProjectId ?? NO_SELECTION);
        setCategory(NO_SELECTION);
        setInitiative(presetInitiative?.id ?? NO_SELECTION);
      }
      setInitiativeNotice("");
      setHasChanges(false);
    }
    // originalInitiativeOf only reads `initiatives`, already a dependency.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, task, projects, initiatives, defaultStatus, defaultProjectId, defaultInitiativeId, resetTitle]);

  useEffect(() => {
    if (!isOpen || !task) return;
    const originalProject =
      projects.find((p) => p.name === task.project)?.id ?? NO_SELECTION;
    const changed =
      titleField.title !== task.title ||
      description !== (task.description ?? "") ||
      status !== task.status ||
      project !== originalProject ||
      category !== (task.category ?? NO_SELECTION) ||
      initiative !== originalInitiativeOf(task);
    setHasChanges(changed);
    // originalInitiativeOf only reads `initiatives`, already a dependency.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [titleField.title, description, status, project, category, initiative, task, projects, initiatives, isOpen]);

  const handleSave = () => {
    if (!titleField.validate()) return;

    const selectedProject = projects.find((p) => p.id === project);
    const originalProject = projects.find((p) => p.name === task?.project);
    // The client follows the project, but only when the project changes: a bulk
    // edit can give a task its own client, which editing its title must not undo.
    const keepsProject = isEditMode && project === (originalProject?.id ?? NO_SELECTION);
    const data = {
      title: titleField.title.trim(),
      description: description.trim() || undefined,
      project: keepsProject ? task?.project : selectedProject?.name,
      client: keepsProject ? task?.client : selectedProject?.client,
      category: category === NO_SELECTION ? undefined : category,
      priority: task?.priority ?? 0,
      linkedTaskId: task?.linkedTaskId,
      initiativeId: initiative === NO_SELECTION ? undefined : initiative,
    };

    if (isEditMode && task) {
      updatePlannedTask(task.id, { ...data, status });
    } else {
      addPlannedTask({ ...data, status: defaultStatus });
    }
    onClose();
  };

  return (
    <FormDialog
      open={isOpen}
      onClose={onClose}
      title={isEditMode ? "Edit Task" : "New Task"}
      description={isEditMode ? "Update this task." : "Add a task to your board to work on later."}
      submitLabel={isEditMode ? "Save Changes" : "Add Task"}
      submitDisabled={isEditMode && !hasChanges}
      onSubmit={handleSave}
    >
      <TaskFormFields
        idPrefix="planned"
        titleField={titleField}
        titlePlaceholder="What needs to be done?"
        description={description}
        onDescriptionChange={setDescription}
        descriptionPlaceholder="Details, links, or a checklist. Markdown works here."
        category={category}
        onCategoryChange={setCategory}
        project={project}
        onProjectChange={handleProjectChange}
        afterProject={
          <div className="space-y-1">
            <Label htmlFor="planned-initiative">Initiative</Label>
            <ResponsiveSelect
              id="planned-initiative"
              className="w-full"
              value={initiative}
              onValueChange={(v) => {
                setInitiative(v);
                setInitiativeNotice("");
              }}
              options={initiativeOptions}
              disabled={project === NO_SELECTION}
              aria-describedby="planned-initiative-help"
            />
            <p id="planned-initiative-help" className="text-xs text-muted-foreground" aria-live="polite">
              {initiativeNotice ||
                (project === NO_SELECTION
                  ? "Choose a project to link this task to one of its initiatives."
                  : initiativeOptions.length === 1
                    ? "This project has no open initiatives yet. Add one from its Planning page."
                    : "Time on this task counts toward the initiative's progress.")}
            </p>
          </div>
        }
      >
        {isEditMode && task && (
          <>
            <div className="space-y-1">
              <Label htmlFor="planned-status">Status</Label>
              <ResponsiveSelect
                id="planned-status"
                className="w-full"
                value={status}
                onValueChange={(v) => setStatus(v as PlannedTaskStatus)}
                options={(Object.keys(PLANNED_TASK_STATUS_LABELS) as PlannedTaskStatus[]).map((s) => ({
                  value: s,
                  label: PLANNED_TASK_STATUS_LABELS[s],
                }))}
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="planned-time-spent">Time Spent</Label>
              <Input
                id="planned-time-spent"
                name="planned-time-spent"
                readOnly
                aria-readonly="true"
                value={formatDuration(task.timeSpent)}
              />
            </div>
          </>
        )}
      </TaskFormFields>
    </FormDialog>
  );
};
