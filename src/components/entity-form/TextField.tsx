import React from "react";
import type { Control, FieldPath, FieldValues } from "react-hook-form";
import { FieldError } from "@/components/entity-form/FieldError";
import { FormControl, FormDescription, FormField, FormItem, FormLabel } from "@/components/ui/form";
import { Input } from "@/components/ui/input";

interface TextFieldProps<T extends FieldValues>
  extends Omit<React.ComponentProps<typeof Input>, "name" | "prefix" | "value" | "onChange" | "onBlur" | "ref"> {
  control: Control<T>;
  name: FieldPath<T>;
  label: React.ReactNode;
  /** Beside the label, such as a way back to a list. */
  labelAction?: React.ReactNode;
  /** Drawn inside the field. Decorative: the label or hint has to say it too. */
  prefix?: string;
  suffix?: string;
  hint?: React.ReactNode;
}

/** One labelled line of text, with its error or hint below. */
export function TextField<T extends FieldValues>({
  control,
  name,
  label,
  labelAction,
  prefix,
  suffix,
  hint,
  ...input
}: TextFieldProps<T>) {
  return (
    <FormField
      control={control}
      name={name}
      render={({ field }) => (
        <FormItem data-slot="entity-field">
          <div data-slot="entity-field-label">
            <FormLabel>{label}</FormLabel>
            {labelAction}
          </div>
          <div data-slot="entity-input" data-prefix={prefix ? "" : undefined} data-suffix={suffix ? "" : undefined}>
            {prefix && <span aria-hidden="true">{prefix}</span>}
            <FormControl>
              <Input type="text" {...input} {...field} />
            </FormControl>
            {suffix && <span aria-hidden="true">{suffix}</span>}
          </div>
          {hint && <FormDescription>{hint}</FormDescription>}
          <FieldError />
        </FormItem>
      )}
    />
  );
}
