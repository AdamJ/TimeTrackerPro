import React, { useEffect, useMemo, useRef, useState } from "react";
import { Check, ChevronDown, ChevronRight, Loader2, Plus, RotateCcw, Undo2 } from "lucide-react";
import { ArchiveTaskFields } from "@/components/archive/ArchiveTaskFields";
import { ReturnFocus } from "@/components/ReturnFocus";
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
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { TimePicker } from "@/components/ui/scroll-time-picker";
import { Textarea } from "@/components/ui/textarea";
import type { DayRecord } from "@/contexts/TimeTrackingContext";
import { useIsMobile } from "@/hooks/use-mobile";
import { useTimeTracking } from "@/hooks/useTimeTracking";
import {
  applyTaskDraft,
  buildDayUpdate,
  createDayDraft,
  createTaskDraft,
  getChangeCount,
  getDayChanges,
  getDraftErrors,
  getTaskChanges,
  hasErrors,
  type DayDraft,
  type DayFields,
  type TaskDraft,
} from "@/utils/archiveDraft";
import { countChanges, formatClock, formatDayShort } from "@/utils/archiveUtils";

interface ArchiveEditorProps {
  /** The day to edit. Only read when the editor opens, so mount it anew for each day. */
  day: DayRecord;
  /** The task to start at. */
  taskId?: string;
  onClose: () => void;
  /** Called with the saved day, once it is stored. */
  onSaved: (day: DayRecord) => void;
}

type SaveState = "idle" | "saving" | "failed";

const TASK_COLUMNS = ["Task", "Start", "End", "Time", "Project", "Category", "Description"];

/**
 * Edits a whole archived day at once: every field is live, nothing is stored
 * until Save day, and Save day stores everything in one `updateArchivedDay`.
 * Styled in `src/styles/archive.css`.
 */
export const ArchiveEditor: React.FC<ArchiveEditorProps> = ({ day: initialDay, taskId, onClose, onSaved }) => {
  const { updateArchivedDay, projects, categories } = useTimeTracking();
  const isMobile = useIsMobile();
  // The saved day the changes are counted against. Kept from when the editor
  // opened, because the app shows the new day before it is stored.
  const [day] = useState(initialDay);
  const [draft, setDraft] = useState<DayDraft>(() => createDayDraft(day, projects));
  const [discarded, setDiscarded] = useState<DayDraft | null>(null);
  const [saveState, setSaveState] = useState<SaveState>("idle");
  const [triedToSave, setTriedToSave] = useState(false);
  const [isAskingToLeave, setIsAskingToLeave] = useState(false);
  // On phones the day's own fields and each task fold away.
  const [dayOpen, setDayOpen] = useState(false);
  const [openTaskId, setOpenTaskId] = useState<string | null>(taskId ?? null);

  const contentRef = useRef<HTMLDivElement>(null);
  const saveButtonRef = useRef<HTMLButtonElement>(null);
  // The selector of what to focus after the next render, for when a button removes itself.
  const nextFocusRef = useRef<string | null>(null);
  useEffect(() => {
    if (!nextFocusRef.current) return;
    contentRef.current?.querySelector<HTMLElement>(nextFocusRef.current)?.focus();
    nextFocusRef.current = null;
  });

  const name = formatDayShort(day.startTime);
  const savedTasks = useMemo(() => new Map(day.tasks.map((task) => [task.id, task])), [day]);
  const dayChanges = useMemo(() => getDayChanges(day, draft), [day, draft]);
  const changeCount = getChangeCount(day, draft, projects, categories);
  const errors = useMemo(() => getDraftErrors(day, draft, projects), [day, draft, projects]);
  const isSaving = saveState === "saving";
  const isStopped = triedToSave && hasErrors(errors);

  const edit = (next: DayDraft) => {
    setDraft(next);
    setDiscarded(null);
    if (saveState === "failed") setSaveState("idle");
  };
  const editTask = (id: string, changes: Partial<TaskDraft>) =>
    edit({ ...draft, tasks: draft.tasks.map((task) => (task.id === id ? { ...task, ...changes } : task)) });

  const addTask = () => {
    const task = createTaskDraft(draft);
    edit({ ...draft, tasks: [...draft.tasks, task] });
    setOpenTaskId(task.id);
    nextFocusRef.current = `[id="archive-task-${task.id}-title"]`;
  };
  const removeTask = (id: string) => {
    if (savedTasks.has(id)) {
      editTask(id, { removed: true });
      nextFocusRef.current = `[id="archive-put-back-${id}"]`;
    } else {
      edit({ ...draft, tasks: draft.tasks.filter((task) => task.id !== id) });
      nextFocusRef.current = "#archive-add-task";
    }
  };
  const putBackTask = (id: string) => {
    editTask(id, { removed: false });
    nextFocusRef.current = isMobile ? `[id="archive-toggle-${id}"]` : `[id="archive-remove-${id}"]`;
  };

  const discard = () => {
    setDiscarded(draft);
    setDraft(createDayDraft(day, projects));
    setSaveState("idle");
    setTriedToSave(false);
    nextFocusRef.current = "#archive-undo-discard";
  };
  const undoDiscard = () => {
    if (!discarded) return;
    edit(discarded);
    nextFocusRef.current = "#archive-discard";
  };

  const save = async () => {
    if (isSaving || changeCount === 0) return;
    if (hasErrors(errors)) {
      setTriedToSave(true);
      const badTask = draft.tasks.find((task) => errors.tasks[task.id]);
      // The field can be folded away on a phone, so open its section first.
      if (errors.date || errors.end) setDayOpen(true);
      else if (badTask) setOpenTaskId(badTask.id);
      nextFocusRef.current = "[data-slot='archive-editor-body'] [aria-invalid='true']";
      return;
    }
    const update = buildDayUpdate(day, draft, projects);
    setSaveState("saving");
    // Saving turns the fields off, which would drop focus out of the dialog.
    saveButtonRef.current?.focus();
    try {
      await updateArchivedDay(day.id, update);
    } catch (error) {
      console.error("Failed to save archived day:", error);
      setSaveState("failed");
      return;
    }
    onSaved({ ...day, ...update });
  };

  const requestClose = () => {
    if (isSaving) return;
    if (changeCount > 0) setIsAskingToLeave(true);
    else onClose();
  };

  const focusStart = (e: Event) => {
    e.preventDefault();
    // The task's line on phones, so the keyboard stays down; its title otherwise.
    const target = taskId && (isMobile ? `archive-toggle-${taskId}` : `archive-task-${taskId}-title`);
    const element = target ? document.getElementById(target) : null;
    (element ?? contentRef.current)?.focus();
    if (isMobile) element?.scrollIntoView({ block: "start" });
  };

  const status = isSaving
    ? `Saving ${countChanges(changeCount)}`
    : saveState === "failed"
      ? "Not saved. Check your connection."
      : isStopped
        ? "Not saved. Fix the marked fields."
        : changeCount > 0
          ? <>{countChanges(changeCount)}<span data-part="rest"> not saved yet</span></>
          : discarded
            ? "Changes discarded"
            : "No changes yet";

  const dayField = (field: keyof DayFields) => ({
    "data-field": field,
    "data-changed": dayChanges.some((change) => change.field === field) ? "" : undefined,
  });
  const showDayFields = !isMobile || dayOpen;

  return (
    <Dialog open onOpenChange={(open) => !open && requestClose()}>
      <DialogContent
        ref={contentRef}
        data-editor="archive"
        className="md:block md:max-h-[calc(100dvh-2rem)] md:max-w-[min(80rem,calc(100vw-2rem))] md:overflow-y-auto md:p-(--editor-gutter)"
        onOpenAutoFocus={focusStart}
        tabIndex={-1}
      >
        <ReturnFocus />
        <DialogTitle className="text-2xl leading-tight">Edit {name}</DialogTitle>
        <DialogDescription className="sr-only">
          Change the day and its tasks. Nothing is saved until you press Save day.
        </DialogDescription>
        <form
          noValidate
          data-slot="archive-editor"
          onSubmit={(e) => {
            e.preventDefault();
            void save();
          }}
        >
          <fieldset disabled={isSaving} data-slot="archive-editor-body">
            <legend className="sr-only">{name}</legend>
            {isMobile && (
              <button
                type="button"
                data-slot="archive-edit-toggle"
                aria-expanded={dayOpen}
                onClick={() => setDayOpen((open) => !open)}
              >
                <span data-part="title">Date, hours, and notes</span>
                <span data-part="meta">
                  {formatClock(day.startTime)} to {formatClock(day.endTime)}
                </span>
                {dayChanges.length > 0 && <span data-part="state">Edited</span>}
                {dayOpen ? <ChevronDown aria-hidden="true" /> : <ChevronRight aria-hidden="true" />}
              </button>
            )}
            {showDayFields && (
              <div data-slot="archive-edit-day">
                <div {...dayField("date")}>
                  <Label htmlFor="archive-day-date">Date</Label>
                  <Input
                    id="archive-day-date"
                    type="date"
                    value={draft.date}
                    onChange={(e) => edit({ ...draft, date: e.target.value })}
                    aria-invalid={!!errors.date}
                    aria-describedby={errors.date ? "archive-day-date-error" : undefined}
                  />
                </div>
                <div {...dayField("start")}>
                  <Label htmlFor="archive-day-start">Day started</Label>
                  <TimePicker
                    id="archive-day-start"
                    value={draft.start}
                    onValueChange={(start) => edit({ ...draft, start })}
                  />
                </div>
                <div {...dayField("end")}>
                  <Label htmlFor="archive-day-end">Day ended</Label>
                  <TimePicker
                    id="archive-day-end"
                    value={draft.end}
                    onValueChange={(end) => edit({ ...draft, end })}
                    aria-invalid={!!errors.end}
                    aria-describedby={errors.end ? "archive-day-end-error" : undefined}
                  />
                </div>
                <div {...dayField("notes")}>
                  <Label htmlFor="archive-day-notes">Notes</Label>
                  <Textarea
                    id="archive-day-notes"
                    // As tall as the notes, where the browser can do that. Two lines elsewhere.
                    className="max-h-40 min-h-11 field-sizing-content"
                    rows={2}
                    value={draft.notes}
                    onChange={(e) => edit({ ...draft, notes: e.target.value })}
                  />
                </div>
                {(errors.date || errors.end || dayChanges.length > 0) && (
                  <div data-field="messages">
                    {errors.date && (
                      <p id="archive-day-date-error" role="alert" data-slot="archive-field-error">
                        {errors.date}
                      </p>
                    )}
                    {errors.end && (
                      <p id="archive-day-end-error" role="alert" data-slot="archive-field-error">
                        {errors.end}
                      </p>
                    )}
                    {dayChanges.length > 0 && (
                      <p data-slot="archive-changes">{dayChanges.map((change) => change.text).join(". ")}</p>
                    )}
                  </div>
                )}
              </div>
            )}

            <div data-slot="archive-edit-tasks">
              <h3 className="sr-only">Tasks</h3>
              {/* Drawn headings. Every field has its own label too. */}
              <div data-slot="archive-edit-columns" aria-hidden="true">
                {TASK_COLUMNS.map((column) => (
                  <span key={column}>{column}</span>
                ))}
              </div>
              <ul>
                {draft.tasks.map((task) => {
                  const saved = savedTasks.get(task.id);
                  const taskErrors = errors.tasks[task.id];
                  return (
                    <ArchiveTaskFields
                      key={task.id}
                      draft={task}
                      saved={saved}
                      result={applyTaskDraft(day, task, projects)}
                      changes={saved ? getTaskChanges(saved, task, projects, categories) : []}
                      // A task just added isn't told off for its empty title until Save day.
                      errors={saved || triedToSave ? taskErrors : { end: taskErrors?.end }}
                      projects={projects}
                      categories={categories}
                      isOpen={isMobile ? openTaskId === task.id : undefined}
                      onToggle={() => setOpenTaskId((open) => (open === task.id ? null : task.id))}
                      onChange={(changes) => editTask(task.id, changes)}
                      onRemove={() => removeTask(task.id)}
                      onPutBack={() => putBackTask(task.id)}
                    />
                  );
                })}
              </ul>
              <Button
                type="button"
                id="archive-add-task"
                variant="ghost"
                className="h-11 px-3 text-primary hover:text-primary"
                onClick={addTask}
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
            <p role="status">{status}</p>
            {changeCount > 0 ? (
              <>
                {!isSaving && (
                  <Button type="button" id="archive-discard" variant="ghost" className="h-11" onClick={discard}>
                    Discard
                  </Button>
                )}
                <Button
                  key="save"
                  ref={saveButtonRef}
                  type="submit"
                  className="h-11"
                  // Not `disabled`, which would drop focus while it saves.
                  aria-disabled={isSaving}
                  onMouseDown={(e) => e.preventDefault()}
                >
                  {isSaving ? (
                    <Loader2 aria-hidden="true" className="animate-spin" />
                  ) : saveState === "failed" ? (
                    <RotateCcw aria-hidden="true" />
                  ) : (
                    <Check aria-hidden="true" />
                  )}
                  {saveState === "failed" ? "Try again" : "Save day"}
                </Button>
              </>
            ) : (
              <>
                {discarded && (
                  <Button type="button" id="archive-undo-discard" variant="ghost" className="h-11" onClick={undoDiscard}>
                    <Undo2 aria-hidden="true" />
                    Undo
                  </Button>
                )}
                <Button key="close" type="button" variant="outline" className="h-11 border" onClick={onClose}>
                  Close
                </Button>
              </>
            )}
          </div>
        </form>

        <AlertDialog open={isAskingToLeave} onOpenChange={setIsAskingToLeave}>
          <AlertDialogContent>
            <ReturnFocus />
            <AlertDialogHeader>
              <AlertDialogTitle>Save your changes to {name}?</AlertDialogTitle>
              <AlertDialogDescription>
                You have {countChanges(changeCount)} not saved yet.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Keep editing</AlertDialogCancel>
              <Button type="button" variant="outline" onClick={onClose}>
                Discard
              </Button>
              <AlertDialogAction onClick={() => void save()}>Save day</AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </DialogContent>
    </Dialog>
  );
};
