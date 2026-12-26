import React, { useState } from "react";
import { ChevronDown, ChevronRight, Copy, Trash2, Undo2 } from "lucide-react";
import { MarkdownField } from "@/components/MarkdownField";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ResponsiveSelect, type ResponsiveSelectOption } from "@/components/ui/responsive-select";
import { TimePicker } from "@/components/ui/scroll-time-picker";
import type { Project, Task } from "@/contexts/TimeTrackingContext";
import type { TaskCategory } from "@/config/categories";
import { formatClock } from "@/utils/archiveUtils";
import { DELETED_PROJECT, NONE, type FieldChange, type TaskDraft, type TaskFields } from "@/utils/archiveDraft";
import { formatDuration } from "@/utils/timeUtil";

interface ArchiveTaskFieldsProps {
  draft: TaskDraft;
  /** The task as last saved, or undefined for one just added. */
  saved?: Task;
  /** The task as Save day would write it, for its times and duration. */
  result: Task;
  changes: FieldChange<keyof TaskFields>[];
  errors?: { title?: string; end?: string };
  projects: Project[];
  categories: TaskCategory[];
  /** On phones, whether the fields show. Undefined where they always do. */
  isOpen?: boolean;
  onToggle: () => void;
  onChange: (changes: Partial<TaskDraft>) => void;
  /** Without it there is no Remove button. */
  onRemove?: () => void;
  onPutBack?: () => void;
  /** Adds a Copy button. Only in Add past day, where every task is new, so none is marked as such. */
  onCopy?: () => void;
}

const Blaze: React.FC<{ color?: string }> = ({ color }) =>
  color ? <span data-slot="blaze" style={{ "--blaze": color } as React.CSSProperties} aria-hidden="true" /> : null;

/** One task in the Archive editor: a row of fields, folded to one line on phones. */
export const ArchiveTaskFields: React.FC<ArchiveTaskFieldsProps> = ({
  draft,
  saved,
  result,
  changes,
  errors,
  projects,
  categories,
  isOpen,
  onToggle,
  onChange,
  onRemove,
  onPutBack,
  onCopy,
}) => {
  const [showDescription, setShowDescription] = useState(false);
  const fieldId = (field: keyof TaskFields) => `archive-task-${draft.id}-${field}`;
  const isChanged = (field: keyof TaskFields) => (changes.some((c) => c.field === field) ? "" : undefined);
  const name = draft.title.trim() || saved?.title || "New task";
  const category = categories.find((c) => c.id === draft.category);
  const folds = isOpen !== undefined;

  if (draft.removed) {
    return (
      <li data-slot="archive-edit-task" data-removed="">
        <p data-slot="archive-removed">
          <s>{saved?.title}</s> Removed when you save
        </p>
        <Button
          type="button"
          id={`archive-put-back-${draft.id}`}
          variant="outline"
          className="h-11 border"
          onClick={onPutBack}
        >
          <Undo2 aria-hidden="true" />
          Put back <span className="sr-only">{saved?.title}</span>
        </Button>
      </li>
    );
  }

  const state = onCopy ? null : !saved ? "New" : changes.length > 0 ? "Edited" : null;
  const toggle = folds && (
    <button
      type="button"
      id={`archive-toggle-${draft.id}`}
      data-slot="archive-edit-toggle"
      aria-expanded={isOpen}
      onClick={onToggle}
    >
      <span data-part="title">{name}</span>
      {!isOpen && (
        <span data-part="meta">
          <Blaze color={category?.color} />
          {category && <span>{category.name}</span>}
          <span>
            {formatClock(result.startTime)}
            {result.endTime && ` to ${formatClock(result.endTime)}`}
          </span>
        </span>
      )}
      {state && <span data-part="state">{state}</span>}
      <span data-part="time">{formatDuration(result.duration ?? 0)}</span>
      {isOpen ? <ChevronDown aria-hidden="true" /> : <ChevronRight aria-hidden="true" />}
    </button>
  );

  if (folds && !isOpen) {
    return <li data-slot="archive-edit-task" data-folded="">{toggle}</li>;
  }

  const projectOptions: ResponsiveSelectOption[] = [
    { value: NONE, label: "No project" },
    ...(saved?.project && !projects.some((p) => p.name === saved.project)
      ? [{ value: DELETED_PROJECT, label: saved.project }]
      : []),
    ...projects.map((p) => ({ value: p.id, label: p.name })),
  ];
  const categoryOptions: ResponsiveSelectOption[] = [
    { value: NONE, label: "No category" },
    ...(saved?.category && !categories.some((c) => c.id === saved.category)
      ? [{ value: saved.category, label: "Deleted category" }]
      : []),
    ...categories.map((c) => ({
      value: c.id,
      textLabel: c.name,
      label: (
        <span className="flex items-center gap-2">
          <Blaze color={c.color} />
          {c.name}
        </span>
      ),
    })),
  ];

  return (
    <li data-slot="archive-edit-task" data-open={folds ? "" : undefined}>
      {toggle}
      <div role="group" aria-label={name} data-slot="archive-edit-fields">
        <div data-field="title" data-changed={isChanged("title")}>
          <Label htmlFor={fieldId("title")}>Title</Label>
          <Input
            id={fieldId("title")}
            autoComplete="off"
            required
            value={draft.title}
            onChange={(e) => onChange({ title: e.target.value })}
            aria-invalid={!!errors?.title}
            aria-describedby={errors?.title ? `${fieldId("title")}-error` : undefined}
          />
          {errors?.title && (
            <p id={`${fieldId("title")}-error`} data-slot="archive-field-error">
              {errors.title}
            </p>
          )}
        </div>
        <div data-field="start" data-changed={isChanged("start")}>
          <Label htmlFor={fieldId("start")}>Start</Label>
          <TimePicker id={fieldId("start")} value={draft.start} onValueChange={(start) => onChange({ start })} />
        </div>
        <div data-field="end" data-changed={isChanged("end")}>
          <Label htmlFor={fieldId("end")}>End</Label>
          <TimePicker
            id={fieldId("end")}
            value={draft.end}
            onValueChange={(end) => onChange({ end })}
            aria-invalid={!!errors?.end}
            aria-describedby={errors?.end ? `${fieldId("end")}-error` : undefined}
          />
          {errors?.end && (
            <p id={`${fieldId("end")}-error`} role="alert" data-slot="archive-field-error">
              {errors.end}
            </p>
          )}
        </div>
        {!folds && (
          <p data-field="time">
            <span className="sr-only">Time: </span>
            {formatDuration(result.duration ?? 0)}
          </p>
        )}
        <div data-field="project" data-changed={isChanged("project")}>
          <Label htmlFor={fieldId("project")}>Project</Label>
          <ResponsiveSelect
            id={fieldId("project")}
            value={draft.project}
            onValueChange={(project) => onChange({ project })}
            options={projectOptions}
          />
        </div>
        <div data-field="category" data-changed={isChanged("category")}>
          <Label htmlFor={fieldId("category")}>Category</Label>
          <ResponsiveSelect
            id={fieldId("category")}
            value={draft.category}
            onValueChange={(value) => onChange({ category: value })}
            options={categoryOptions}
          />
        </div>
        <div data-field="notes">
          {!showDescription && (
            <button
              type="button"
              data-slot="archive-description-button"
              aria-expanded={false}
              onClick={() => setShowDescription(true)}
            >
              {draft.description.trim() ? (
                <>
                  <span className="sr-only">Edit description: </span>
                  <span>{draft.description.trim().split("\n")[0]}</span>
                </>
              ) : (
                <span>Add description</span>
              )}
            </button>
          )}
          {changes.length > 0 && (
            <p data-slot="archive-changes">{changes.map((change) => change.text).join(". ")}</p>
          )}
        </div>
        <div data-field="remove">
          {onCopy && (
            <Button type="button" variant="ghost" className="h-11 min-w-11 px-3" onClick={onCopy}>
              <Copy aria-hidden="true" />
              <span data-part="label">
                Copy <span className="sr-only">{name}</span>
              </span>
            </Button>
          )}
          {onRemove && (
            <Button
              type="button"
              id={`archive-remove-${draft.id}`}
              variant="ghost"
              className="h-11 min-w-11 px-3 text-destructive hover:text-destructive"
              onClick={onRemove}
            >
              <Trash2 aria-hidden="true" />
              <span data-part="label">
                Remove <span className="sr-only">{name}</span>
              </span>
            </Button>
          )}
        </div>
        {showDescription && (
          <div data-field="description" data-changed={isChanged("description")}>
            <MarkdownField
              id={fieldId("description")}
              label="Description"
              rows={3}
              // Opened by the button above, so this is where the user is headed.
              autoFocus
              value={draft.description}
              onChange={(description) => onChange({ description })}
            />
          </div>
        )}
      </div>
    </li>
  );
};
