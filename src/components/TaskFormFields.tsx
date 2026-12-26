import React from "react";
import { FieldMessage } from "@/components/entity-form/FieldError";
import { MarkdownField } from "@/components/MarkdownField";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ResponsiveSelect } from "@/components/ui/responsive-select";
import { useTimeTracking } from "@/hooks/useTimeTracking";
import type { TaskTitleField } from "@/hooks/useTaskTitleField";

/** Value used by the category and project selects for "nothing chosen". */
export const NO_SELECTION = "none";

interface TaskFormFieldsProps {
  /** Prefix for element ids, so two forms on a page never share one. */
  idPrefix: string;
  titleField: TaskTitleField;
  titlePlaceholder: string;
  /** Focus the title when the fields appear (on by default). */
  autoFocusTitle?: boolean;
  description: string;
  onDescriptionChange: (value: string) => void;
  descriptionPlaceholder: string;
  category: string;
  onCategoryChange: (value: string) => void;
  project: string;
  onProjectChange: (value: string) => void;
  /** A field that depends on the project, such as the initiative. Moves the project first, with this beside it. */
  besideProject?: React.ReactNode;
  /** Goes beside the category once the project has moved, such as the status. */
  besideCategory?: React.ReactNode;
}

/**
 * The fields every task form shares: title, description with a Markdown preview,
 * category, and project. Used by Start new task, Edit task, and the board's task
 * form, so all of them behave and read the same.
 */
export const TaskFormFields: React.FC<TaskFormFieldsProps> = ({
  idPrefix,
  titleField,
  titlePlaceholder,
  autoFocusTitle = true,
  description,
  onDescriptionChange,
  descriptionPlaceholder,
  category,
  onCategoryChange,
  project,
  onProjectChange,
  besideProject,
  besideCategory,
}) => {
  const { projects, categories } = useTimeTracking();
  const titleId = `${idPrefix}-title`;
  const titleErrorId = `${titleId}-error`;

  const categoryField = (
    <div data-slot="entity-field" className="space-y-1.5">
      <Label htmlFor={`${idPrefix}-category`}>Category</Label>
      <ResponsiveSelect
        id={`${idPrefix}-category`}
        className="w-full"
        value={category}
        onValueChange={onCategoryChange}
        options={[
          { value: NO_SELECTION, label: "No category" },
          ...categories.map((c) => ({
            value: c.id,
            textLabel: c.name,
            label: (
              <span className="flex min-w-0 items-center gap-2">
                <span
                  data-slot="blaze"
                  aria-hidden="true"
                  style={{ "--blaze": c.color } as React.CSSProperties}
                />
                <span className="truncate">{c.name}</span>
              </span>
            ),
          })),
        ]}
      />
    </div>
  );
  const projectField = (
    <div data-slot="entity-field" className="space-y-1.5">
      <Label htmlFor={`${idPrefix}-project`}>Project</Label>
      <ResponsiveSelect
        id={`${idPrefix}-project`}
        className="w-full"
        value={project}
        onValueChange={onProjectChange}
        options={[
          { value: NO_SELECTION, label: "No project" },
          ...projects.map((p) => ({
            value: p.id,
            textLabel: p.name,
            // The client only shows in the list, since the closed field has little room.
            label: (
              <span data-slot="project-option">
                {p.name} <span data-part="client">{p.client}</span>
              </span>
            ),
          })),
        ]}
      />
    </div>
  );

  return (
    <div className="flex flex-col gap-(--field-gap,0.875rem)">
      <div data-slot="entity-field" className="space-y-1.5">
        <Label htmlFor={titleId}>
          Task title <span className="font-normal text-muted-foreground">(required)</span>
        </Label>
        <div data-slot="entity-name" data-invalid={titleField.error ? "" : undefined}>
          <Input
            id={titleId}
            ref={titleField.ref}
            type="text"
            autoComplete="off"
            value={titleField.title}
            onChange={(e) => titleField.setTitle(e.target.value)}
            onBlur={titleField.markTouched}
            placeholder={titlePlaceholder}
            required
            aria-invalid={!!titleField.error}
            aria-describedby={titleField.error ? titleErrorId : undefined}
            autoFocus={autoFocusTitle}
          />
        </div>
        <FieldMessage id={titleErrorId}>{titleField.error}</FieldMessage>
      </div>

      <MarkdownField
        id={`${idPrefix}-description`}
        label="Description"
        value={description}
        onChange={onDescriptionChange}
        placeholder={descriptionPlaceholder}
        rows={3}
      />

      {besideProject ? (
        <>
          <div data-slot="entity-pair" data-stack="">
            {projectField}
            {besideProject}
          </div>
          <div data-slot="entity-pair">
            {categoryField}
            {besideCategory}
          </div>
        </>
      ) : (
        <div data-slot="entity-pair">
          {categoryField}
          {projectField}
        </div>
      )}
    </div>
  );
};
