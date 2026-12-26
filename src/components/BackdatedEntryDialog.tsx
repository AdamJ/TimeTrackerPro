import React, { useRef, useState } from "react";
import { Check, Loader2, Plus } from "lucide-react";
import { ArchiveDayFields } from "@/components/archive/ArchiveDayFields";
import { ArchiveTaskFields } from "@/components/archive/ArchiveTaskFields";
import { ReturnFocus } from "@/components/ReturnFocus";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useIsMobile } from "@/hooks/use-mobile";
import { getNeighborId, useNextFocus } from "@/hooks/useNextFocus";
import { useTimeTracking } from "@/hooks/useTimeTracking";
import { applyTaskDraft, hasErrors, type DayDraft, type TaskDraft } from "@/utils/archiveDraft";
import {
  buildPastDay,
  copyPastTask,
  createPastDay,
  createPastTask,
  getLatestPastDate,
  getPastDayErrors,
} from "@/utils/pastDayDraft";
import { formatDuration } from "@/utils/timeUtil";

interface BackdatedEntryDialogProps {
  isOpen: boolean;
  onClose: () => void;
}

type SaveState = "idle" | "saving" | "failed";

const TASK_COLUMNS = ["Task", "Start", "End", "Time", "Project", "Category", "Description"];

const PastDayForm: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const { addBackdatedDay, projects, categories } = useTimeTracking();
  const isMobile = useIsMobile();
  const [base] = useState(createPastDay);
  const [draft, setDraft] = useState<DayDraft>(base.draft);
  const [openTaskId, setOpenTaskId] = useState<string | null>(draft.tasks[0].id);
  const [saveState, setSaveState] = useState<SaveState>("idle");
  const [triedToSave, setTriedToSave] = useState(false);
  const contentRef = useRef<HTMLDivElement>(null);
  const saveButtonRef = useRef<HTMLButtonElement>(null);
  const focusNext = useNextFocus();

  const errors = getPastDayErrors(base.day, draft, projects);
  const isSaving = saveState === "saving";
  const isStopped = triedToSave && hasErrors(errors);
  const total = draft.tasks.reduce((sum, task) => sum + (applyTaskDraft(base.day, task, projects).duration ?? 0), 0);

  const edit = (changes: Partial<DayDraft>) => {
    setDraft((current) => ({ ...current, ...changes }));
    if (saveState === "failed") setSaveState("idle");
  };
  const addTask = (task: TaskDraft, index: number) => {
    edit({ tasks: [...draft.tasks.slice(0, index), task, ...draft.tasks.slice(index)] });
    setOpenTaskId(task.id);
    focusNext(`archive-task-${task.id}-title`);
  };
  const removeTask = (index: number) => {
    const neighbor = getNeighborId(draft.tasks, index);
    edit({ tasks: draft.tasks.filter((_, i) => i !== index) });
    focusNext(neighbor ? `archive-${isMobile ? "toggle" : "remove"}-${neighbor}` : "archive-add-task");
  };

  const save = async () => {
    if (isSaving) return;
    if (hasErrors(errors)) {
      setTriedToSave(true);
      const badTask = draft.tasks.find((task) => errors.tasks[task.id]);
      if (errors.date || errors.end) {
        focusNext(errors.date ? "archive-day-date" : "archive-day-end");
      } else if (badTask) {
        // It can be folded away on a phone.
        setOpenTaskId(badTask.id);
        focusNext(`archive-task-${badTask.id}-${errors.tasks[badTask.id].title ? "title" : "end"}`);
      }
      return;
    }
    setSaveState("saving");
    // Saving turns the fields off, which would drop focus out of the dialog.
    saveButtonRef.current?.focus();
    try {
      await addBackdatedDay(buildPastDay(base.day, draft, projects));
    } catch {
      // `addBackdatedDay` says so too. What was typed stays here to try again.
      setSaveState("failed");
      return;
    }
    onClose();
  };

  return (
    <Dialog open onOpenChange={(open) => !open && !isSaving && onClose()}>
      <DialogContent
        ref={contentRef}
        data-editor="archive"
        data-title-bar=""
        className="gap-0 overflow-hidden p-0 md:flex md:max-h-[calc(100dvh-1.5rem)] md:max-w-[min(80rem,calc(100vw-2rem))] md:overflow-hidden md:p-0"
        // Open without the keyboard on phones, so the whole day shows.
        onOpenAutoFocus={(e) => {
          if (!isMobile) return;
          e.preventDefault();
          contentRef.current?.focus();
        }}
        tabIndex={-1}
      >
        <ReturnFocus />
        <DialogHeader className="space-y-0 text-left">
          <DialogTitle className="text-2xl leading-[1.2] tracking-normal">Add past day</DialogTitle>
          <DialogDescription className="sr-only">
            Record a day you already worked. It goes straight to your Archive.
          </DialogDescription>
        </DialogHeader>
        <form
          noValidate
          data-slot="archive-editor"
          onSubmit={(e) => {
            e.preventDefault();
            void save();
          }}
        >
          <fieldset disabled={isSaving} data-slot="archive-editor-body">
            <legend className="sr-only">Past day</legend>
            <ArchiveDayFields
              fields={draft}
              errors={{ date: triedToSave ? errors.date : undefined, end: errors.end }}
              maxDate={getLatestPastDate()}
              onChange={edit}
            />
            <div data-slot="archive-edit-tasks">
              <h3 className="sr-only">Tasks</h3>
              {/* Drawn headings. Every field has its own label too. */}
              <div data-slot="archive-edit-columns" aria-hidden="true">
                {TASK_COLUMNS.map((column) => (
                  <span key={column}>{column}</span>
                ))}
              </div>
              <ul>
                {draft.tasks.map((task, index) => (
                  <ArchiveTaskFields
                    key={task.id}
                    draft={task}
                    result={applyTaskDraft(base.day, task, projects)}
                    changes={[]}
                    errors={triedToSave ? errors.tasks[task.id] : { end: errors.tasks[task.id]?.end }}
                    projects={projects}
                    categories={categories}
                    isOpen={isMobile ? openTaskId === task.id : undefined}
                    onToggle={() => setOpenTaskId((open) => (open === task.id ? null : task.id))}
                    onChange={(changes) =>
                      edit({ tasks: draft.tasks.map((t) => (t.id === task.id ? { ...t, ...changes } : t)) })
                    }
                    onCopy={() => addTask(copyPastTask(task), index + 1)}
                    onRemove={draft.tasks.length > 1 ? () => removeTask(index) : undefined}
                  />
                ))}
              </ul>
              <Button
                type="button"
                id="archive-add-task"
                variant="ghost"
                className="h-11 px-3 text-primary hover:text-primary"
                onClick={() => addTask(createPastTask(draft), draft.tasks.length)}
              >
                <Plus aria-hidden="true" />
                Add task
              </Button>
            </div>
          </fieldset>

          <div
            data-slot="archive-save-bar"
            data-pinned-footer=""
            data-failed={saveState === "failed" || isStopped ? "" : undefined}
          >
            <p role="status">
              {isSaving
                ? "Saving"
                : saveState === "failed"
                  ? "Not saved. Check your connection."
                  : isStopped
                    ? "Not saved. Fix the marked fields."
                    : `${draft.tasks.length} ${draft.tasks.length === 1 ? "task" : "tasks"}, ${formatDuration(total)}`}
            </p>
            {!isSaving && (
              <Button type="button" variant="ghost" className="h-11" onClick={onClose}>
                Cancel
              </Button>
            )}
            <Button
              ref={saveButtonRef}
              type="submit"
              className="h-11"
              // Not `disabled`, which would drop focus while it saves.
              aria-disabled={isSaving}
              onMouseDown={(e) => e.preventDefault()}
            >
              {isSaving ? (
                <Loader2 aria-hidden="true" className="animate-spin" />
              ) : (
                <Check aria-hidden="true" />
              )}
              {saveState === "failed" ? "Try again" : "Add day"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
};

/**
 * Add past day: the Archive's day editor, for a day that isn't saved yet.
 * Styled in `src/styles/archive.css`.
 */
export const BackdatedEntryDialog: React.FC<BackdatedEntryDialogProps> = ({ isOpen, onClose }) =>
  isOpen ? <PastDayForm onClose={onClose} /> : null;
