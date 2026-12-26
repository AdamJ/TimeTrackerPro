import React, { useEffect, useState } from "react";
import { FieldMessage } from "@/components/entity-form/FieldError";
import { FormDialog } from "@/components/FormDialog";
import { StatusSign } from "@/components/StatusSign";
import { NO_SELECTION, TaskFormFields } from "@/components/TaskFormFields";
import { Label } from "@/components/ui/label";
import { TimePicker } from "@/components/ui/scroll-time-picker";
import type { Task } from "@/contexts/TimeTrackingContext";
import { useIsMobile } from "@/hooks/use-mobile";
import { useTaskTitleField } from "@/hooks/useTaskTitleField";
import { useTimeTracking } from "@/hooks/useTimeTracking";
import { resolveSpan } from "@/utils/archiveDraft";
import { elapsedMs, END_BEFORE_START_MESSAGE, formatDuration, formatTimeForInput } from "@/utils/timeUtil";

interface TaskEditDialogProps {
  task: Task;
  isOpen: boolean;
  onClose: () => void;
}

/** Edits a task of the open day, or of an ended day that isn't posted yet. */
export const TaskEditDialog: React.FC<TaskEditDialogProps> = ({ task, isOpen, onClose }) => {
  const { updateTask, adjustTaskTime, projects, categories } = useTimeTracking();
  const isMobile = useIsMobile();
  const titleField = useTaskTitleField();
  const { reset: resetTitle } = titleField;

  const isRunning = !task.endTime;
  const saved = {
    description: task.description ?? "",
    project: projects.find((p) => p.name === task.project)?.id ?? NO_SELECTION,
    category: categories.find((c) => c.id === task.category)?.id ?? NO_SELECTION,
    start: formatTimeForInput(task.startTime),
    end: task.endTime ? formatTimeForInput(task.endTime) : "",
  };
  const [fields, setFields] = useState(saved);
  const edit = (changes: Partial<typeof saved>) => setFields((current) => ({ ...current, ...changes }));

  useEffect(() => {
    if (!isOpen) return;
    resetTitle(task.title);
    setFields(saved);
    // Only when it opens, so a sync from another device doesn't replace what is being typed.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, task.id]);

  const timesChanged = fields.start !== saved.start || fields.end !== saved.end;
  const { startTime, endTime } = resolveSpan(
    task.startTime,
    task.endTime ?? task.startTime,
    fields.start,
    fields.end || fields.start,
  );
  const timeError = !isRunning && timesChanged && endTime < startTime ? END_BEFORE_START_MESSAGE : "";
  const duration = isRunning
    ? elapsedMs(timesChanged ? startTime : task.startTime, new Date())
    : timesChanged
      ? elapsedMs(startTime, endTime)
      : task.duration ?? 0;
  const total = timeError ? "…" : formatDuration(duration);

  const handleSubmit = () => {
    if (!titleField.validate()) return;
    if (timeError) {
      document.getElementById("edit-task-end")?.focus();
      return;
    }

    // Only what changed: a project or category deleted since shows as none here, and stays on the task.
    const updates: Partial<Task> = {};
    const title = titleField.title.trim();
    if (title !== task.title) updates.title = title;
    if (fields.description !== saved.description) updates.description = fields.description.trim() || undefined;
    if (fields.category !== saved.category) {
      updates.category = fields.category === NO_SELECTION ? undefined : fields.category;
    }
    if (fields.project !== saved.project) {
      const project = projects.find((p) => p.id === fields.project);
      updates.project = project?.name;
      updates.client = project?.client || undefined;
    }

    if (timesChanged) adjustTaskTime(task.id, startTime, isRunning ? undefined : endTime, updates);
    else if (Object.keys(updates).length > 0) updateTask(task.id, updates);
    onClose();
  };

  return (
    <FormDialog
      open={isOpen}
      onClose={onClose}
      title="Edit task"
      description="Change what the task says and when it ran."
      submitLabel="Save task"
      titleBar
      // The title isn't always what needs a change, so the keyboard stays down on phones.
      openWithoutFieldFocus={isMobile}
      onSubmit={handleSubmit}
    >
      <TaskFormFields
        idPrefix="edit-task"
        titleField={titleField}
        titlePlaceholder="What are you working on?"
        autoFocusTitle={!isMobile}
        description={fields.description}
        onDescriptionChange={(description) => edit({ description })}
        descriptionPlaceholder="Details, links, or a checklist. Markdown works here."
        category={fields.category}
        onCategoryChange={(category) => edit({ category })}
        project={fields.project}
        onProjectChange={(project) => edit({ project })}
      />
      <div>
        <div data-slot="task-times">
          <div data-slot="entity-field">
            <Label htmlFor="edit-task-start">Start</Label>
            <div data-slot="entity-input">
              <TimePicker id="edit-task-start" value={fields.start} onValueChange={(start) => edit({ start })} />
            </div>
          </div>
          {isRunning ? (
            <div data-slot="entity-field">
              <span data-slot="entity-group-label">End</span>
              <p data-slot="task-running">
                <StatusSign status="in_progress" />
                Still running
              </p>
            </div>
          ) : (
            <div data-slot="entity-field">
              <Label htmlFor="edit-task-end">End</Label>
              <div data-slot="entity-input">
                <TimePicker
                  id="edit-task-end"
                  value={fields.end}
                  onValueChange={(end) => edit({ end })}
                  aria-invalid={!!timeError}
                  aria-describedby={timeError ? "edit-task-end-error" : undefined}
                />
              </div>
            </div>
          )}
          {!isMobile && (
            <div data-slot="form-total">
              <span>Time</span>
              <strong>{total}</strong>
            </div>
          )}
        </div>
        <FieldMessage id="edit-task-end-error">{timeError}</FieldMessage>
        <p className="mt-1.5 text-sm text-muted-foreground tabular-nums">
          {isMobile && !timeError && (
            <>
              <strong className="text-foreground">{total}</strong>.{" "}
            </>
          )}
          Times round to the nearest 15 minutes.
          {isRunning && " Changing the start changes the running time too."}
        </p>
      </div>
    </FormDialog>
  );
};
