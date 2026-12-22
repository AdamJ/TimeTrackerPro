import React, { useEffect, useState } from "react";
import { FormDialog } from "@/components/FormDialog";
import { NO_SELECTION } from "@/components/TaskFormFields";
import { Label } from "@/components/ui/label";
import { ResponsiveSelect } from "@/components/ui/responsive-select";
import { ToastAction } from "@/components/ui/toast";
import {
  PlannedTask,
  PlannedTaskChange,
  PlannedTaskStatus,
} from "@/contexts/TimeTrackingContext";
import { toast } from "@/hooks/use-toast";
import { useTimeTracking } from "@/hooks/useTimeTracking";
import { PLANNED_TASK_STATUSES, PLANNED_TASK_STATUS_LABELS } from "@/utils/plannedTaskUtils";

interface BulkEditTasksDialogProps {
  tasks: PlannedTask[];
  isOpen: boolean;
  onClose: () => void;
  /** Called after the changes are applied, before the dialog closes. */
  onApplied: () => void;
}

/** Leaves a field as it is on every selected task. */
const NO_CHANGE = "__no_change__";

const taskCount = (count: number) => `${count} ${count === 1 ? "task" : "tasks"}`;

/** Change status, project, client, or category on several board tasks at once. */
export const BulkEditTasksDialog: React.FC<BulkEditTasksDialogProps> = ({
  tasks,
  isOpen,
  onClose,
  onApplied,
}) => {
  const { projects, clients, categories, initiatives, updatePlannedTasks } = useTimeTracking();
  const [status, setStatus] = useState(NO_CHANGE);
  const [project, setProject] = useState(NO_CHANGE);
  const [client, setClient] = useState(NO_CHANGE);
  const [category, setCategory] = useState(NO_CHANGE);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!isOpen) return;
    setStatus(NO_CHANGE);
    setProject(NO_CHANGE);
    setClient(NO_CHANGE);
    setCategory(NO_CHANGE);
    setError("");
  }, [isOpen]);

  const changesProject = project !== NO_CHANGE;
  const selectedProject = projects.find((p) => p.id === project);
  // As in the single-task form, a new project brings its client along unless
  // another client is picked here.
  const projectClientLabel = selectedProject?.client
    ? `Same as project (${selectedProject.client})`
    : "Same as project (no client)";

  const activeProjects = projects
    .filter((p) => !p.archived)
    .sort((a, b) => a.name.localeCompare(b.name));
  const activeClients = clients
    .filter((c) => !c.archived)
    .sort((a, b) => a.name.localeCompare(b.name));

  const choose = (setValue: (value: string) => void) => (value: string) => {
    setValue(value);
    setError("");
  };

  const buildUpdates = (task: PlannedTask): PlannedTaskChange["updates"] => {
    const updates: PlannedTaskChange["updates"] = {};
    if (status !== NO_CHANGE) updates.status = status as PlannedTaskStatus;
    if (category !== NO_CHANGE) updates.category = category === NO_SELECTION ? undefined : category;
    if (changesProject) {
      updates.project = selectedProject?.name;
      updates.client = selectedProject?.client || undefined;
      // Initiatives belong to one project, so a link to another project's is dropped.
      const linked = initiatives.find((i) => i.id === task.initiativeId);
      if (task.initiativeId && linked?.projectId !== selectedProject?.id) {
        updates.initiativeId = undefined;
      }
    }
    if (client !== NO_CHANGE) updates.client = client === NO_SELECTION ? undefined : client;
    return updates;
  };

  const clearedInitiatives = changesProject
    ? tasks.filter((t) => {
      const linked = initiatives.find((i) => i.id === t.initiativeId);
      return linked && linked.projectId !== selectedProject?.id;
    }).length
    : 0;

  const handleSubmit = () => {
    if ([status, project, client, category].every((value) => value === NO_CHANGE)) {
      setError("Choose at least one field to change.");
      return;
    }

    const previous = updatePlannedTasks(tasks.map((t) => ({ id: t.id, updates: buildUpdates(t) })));
    if (previous.length === 0) {
      toast({ title: "Nothing to change", description: "The selected tasks already have these values." });
    } else {
      // Undo puts back only the fields this edit touched, so anything else
      // changed in the meantime stays.
      const undo: PlannedTaskChange[] = previous.map((t) => ({
        id: t.id,
        updates: Object.fromEntries(
          Object.keys(buildUpdates(t)).map((key) => [key, t[key as keyof PlannedTaskChange["updates"]]]),
        ),
      }));
      toast({
        title: `${taskCount(previous.length)} updated`,
        action: (
          <ToastAction altText="Undo the bulk edit" onClick={() => updatePlannedTasks(undo)}>
            Undo
          </ToastAction>
        ),
      });
    }
    onApplied();
    onClose();
  };

  return (
    <FormDialog
      open={isOpen}
      onClose={onClose}
      title={`Edit ${taskCount(tasks.length)}`}
      description="Only the fields you change here are updated. Everything else stays as it is on each task."
      submitLabel={`Update ${taskCount(tasks.length)}`}
      onSubmit={handleSubmit}
    >
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        <div className="space-y-1">
          <Label htmlFor="bulk-project">Project</Label>
          <ResponsiveSelect
            id="bulk-project"
            className="w-full"
            value={project}
            onValueChange={choose(setProject)}
            aria-describedby="bulk-project-help"
            options={[
              { value: NO_CHANGE, label: "No change" },
              { value: NO_SELECTION, label: "No project" },
              ...activeProjects.map((p) => ({
                value: p.id,
                label: p.client ? `${p.name} (${p.client})` : p.name,
              })),
            ]}
          />
        </div>
        <div className="space-y-1">
          <Label htmlFor="bulk-client">Client</Label>
          <ResponsiveSelect
            id="bulk-client"
            className="w-full"
            value={client}
            onValueChange={choose(setClient)}
            aria-describedby="bulk-client-help"
            options={[
              { value: NO_CHANGE, label: changesProject ? projectClientLabel : "No change" },
              { value: NO_SELECTION, label: "No client" },
              ...activeClients.map((c) => ({ value: c.name, label: c.name })),
            ]}
          />
        </div>
        <div className="space-y-1">
          <Label htmlFor="bulk-status">Status</Label>
          <ResponsiveSelect
            id="bulk-status"
            className="w-full"
            value={status}
            onValueChange={choose(setStatus)}
            options={[
              { value: NO_CHANGE, label: "No change" },
              ...PLANNED_TASK_STATUSES.map((s) => ({ value: s, label: PLANNED_TASK_STATUS_LABELS[s] })),
            ]}
          />
        </div>
        <div className="space-y-1">
          <Label htmlFor="bulk-category">Category</Label>
          <ResponsiveSelect
            id="bulk-category"
            className="w-full"
            value={category}
            onValueChange={choose(setCategory)}
            options={[
              { value: NO_CHANGE, label: "No change" },
              { value: NO_SELECTION, label: "No category" },
              ...categories.map((c) => ({ value: c.id, label: c.name })),
            ]}
          />
        </div>
      </div>

      <p id="bulk-client-help" className="text-xs text-muted-foreground">
        A new client applies to time you track on these tasks from now on. Time already tracked keeps
        its client.
      </p>
      <p id="bulk-project-help" className="text-xs text-muted-foreground" aria-live="polite">
        {clearedInitiatives > 0 &&
          `${taskCount(clearedInitiatives)} will be unlinked from an initiative that belongs to another project.`}
      </p>
      {error && (
        <p className="text-sm text-destructive" role="alert">
          {error}
        </p>
      )}
    </FormDialog>
  );
};
