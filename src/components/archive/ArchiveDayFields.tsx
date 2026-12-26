import React from "react";
import { MarkdownField } from "@/components/MarkdownField";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { TimePicker } from "@/components/ui/scroll-time-picker";
import type { DayFields, FieldChange } from "@/utils/archiveDraft";

interface ArchiveDayFieldsProps {
  fields: DayFields;
  errors: { date?: string; end?: string };
  /** The latest date the picker offers, "YYYY-MM-DD". */
  maxDate?: string;
  /** What differs from the saved day. */
  changes?: FieldChange<keyof DayFields>[];
  onChange: (changes: Partial<DayFields>) => void;
}

/** A day's date, hours, and notes, in the Archive editor and Add past day. */
export const ArchiveDayFields: React.FC<ArchiveDayFieldsProps> = ({
  fields,
  errors,
  maxDate,
  changes = [],
  onChange,
}) => {
  const dayField = (field: keyof DayFields) => ({
    "data-field": field,
    "data-changed": changes.some((change) => change.field === field) ? "" : undefined,
  });

  return (
    <div data-slot="archive-edit-day">
      <div {...dayField("date")}>
        <Label htmlFor="archive-day-date">Date</Label>
        <Input
          id="archive-day-date"
          type="date"
          max={maxDate}
          value={fields.date}
          onChange={(e) => onChange({ date: e.target.value })}
          aria-invalid={!!errors.date}
          aria-describedby={errors.date ? "archive-day-date-error" : undefined}
        />
      </div>
      <div {...dayField("start")}>
        <Label htmlFor="archive-day-start">Day started</Label>
        <TimePicker id="archive-day-start" value={fields.start} onValueChange={(start) => onChange({ start })} />
      </div>
      <div {...dayField("end")}>
        <Label htmlFor="archive-day-end">Day ended</Label>
        <TimePicker
          id="archive-day-end"
          value={fields.end}
          onValueChange={(end) => onChange({ end })}
          aria-invalid={!!errors.end}
          aria-describedby={errors.end ? "archive-day-end-error" : undefined}
        />
      </div>
      <div {...dayField("notes")}>
        <MarkdownField
          id="archive-day-notes"
          label="Notes"
          // As tall as the notes, where the browser can do that. One line elsewhere.
          className="max-h-40 min-h-11 field-sizing-content"
          rows={1}
          placeholder="How the day went"
          value={fields.notes}
          onChange={(notes) => onChange({ notes })}
        />
      </div>
      {(errors.date || errors.end || changes.length > 0) && (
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
          {changes.length > 0 && (
            <p data-slot="archive-changes">{changes.map((change) => change.text).join(". ")}</p>
          )}
        </div>
      )}
    </div>
  );
};
