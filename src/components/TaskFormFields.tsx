import React, { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ResponsiveSelect } from "@/components/ui/responsive-select";
import { Textarea } from "@/components/ui/textarea";
import { MarkdownDisplay } from "@/components/MarkdownDisplay";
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
  /** Extra fields (for example status), shown between the description and the category. */
  children?: React.ReactNode;
  /** Fields that depend on the project (for example initiative), shown right after it. */
  afterProject?: React.ReactNode;
}

/**
 * The fields every task form shares: title, description with a Markdown preview,
 * category, and project. Used by "Start New Task" and by the planned-task
 * create/edit form, so both behave and read the same.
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
  children,
  afterProject,
}) => {
  const { projects, categories } = useTimeTracking();
  const titleId = `${idPrefix}-title`;
  const titleErrorId = `${titleId}-error`;
  const descriptionId = `${idPrefix}-description`;
  const [isPreviewing, setIsPreviewing] = useState(false);

  return (
    <div className="space-y-3">
      <div data-slot="task-title-field" className="space-y-1">
        <Label htmlFor={titleId}>
          Task title <span className="font-normal text-muted-foreground">(required)</span>
        </Label>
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
        {titleField.error && (
          <p id={titleErrorId} className="text-sm text-destructive" role="alert">
            {titleField.error}
          </p>
        )}
      </div>

      <div className="space-y-1">
        <div className="flex items-center justify-between">
          <Label htmlFor={descriptionId}>Description</Label>
          <Button
            type="button"
            variant="link"
            size="sm"
            className="px-1 underline"
            onClick={() => setIsPreviewing((previewing) => !previewing)}
          >
            {isPreviewing ? "Edit" : "Preview"}{" "}
            <span className="sr-only">description</span>
          </Button>
        </div>
        {isPreviewing ? (
          <div className="w-full min-h-[120px] p-3 border rounded-md bg-background">
            {description.trim() ? (
              <MarkdownDisplay content={description} />
            ) : (
              <p className="text-sm text-muted-foreground">No description to preview</p>
            )}
          </div>
        ) : (
          <Textarea
            id={descriptionId}
            value={description}
            onChange={(e) => onDescriptionChange(e.target.value)}
            placeholder={descriptionPlaceholder}
            // rows, not min-height: public/pwa.css sets an unlayered min-height on mobile textareas that beats Tailwind
            rows={4}
            className="w-full min-h-[120px] resize-y"
          />
        )}
      </div>

      {children}

      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        <div className="space-y-1">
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
                  <div className="flex items-center space-x-2">
                    <span
                      data-slot="blaze"
                      aria-hidden="true"
                      style={{ "--blaze": c.color } as React.CSSProperties}
                    />
                    <span>{c.name}</span>
                  </div>
                ),
              })),
            ]}
          />
        </div>

        <div className="space-y-1">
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
                textLabel: `${p.name} (${p.client})`,
                label: (
                  <div className="flex flex-col">
                    <span>{p.name}</span>
                    <span className="text-sm text-muted-foreground">{p.client}</span>
                  </div>
                ),
              })),
            ]}
          />
        </div>
      </div>

      {afterProject}
    </div>
  );
};
