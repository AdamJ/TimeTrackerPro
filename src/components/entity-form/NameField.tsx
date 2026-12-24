import React from "react";
import type { Control, FieldPath, FieldValues } from "react-hook-form";
import { FieldError } from "@/components/entity-form/FieldError";
import { FormControl, FormDescription, FormField, FormItem, FormLabel } from "@/components/ui/form";
import { Input } from "@/components/ui/input";

interface NameFieldProps<T extends FieldValues> {
  control: Control<T>;
  name: FieldPath<T>;
  label: string;
  placeholder: string;
  autoComplete?: string;
  /** The mark this name gets in lists, in the color picked. */
  mark?: React.ReactNode;
  hint?: string;
}

/** The name, written on a line like a heading. */
export function NameField<T extends FieldValues>({
  control,
  name,
  label,
  placeholder,
  autoComplete = "off",
  mark,
  hint,
}: NameFieldProps<T>) {
  return (
    <FormField
      control={control}
      name={name}
      render={({ field, fieldState }) => (
        <FormItem data-slot="entity-field">
          <FormLabel>
            {label} <span className="font-normal text-muted-foreground">(required)</span>
          </FormLabel>
          <div data-slot="entity-name" data-invalid={fieldState.invalid || undefined}>
            {mark}
            <FormControl>
              <Input type="text" required autoComplete={autoComplete} placeholder={placeholder} {...field} />
            </FormControl>
          </div>
          {hint && <FormDescription>{hint}</FormDescription>}
          <FieldError />
        </FormItem>
      )}
    />
  );
}
