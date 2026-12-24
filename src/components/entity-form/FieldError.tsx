import React from "react";
import { TriangleAlert } from "lucide-react";
import { useFormField } from "@/components/ui/form";

/** A field's error in words, with a sign, so it never depends on color alone. */
export const FieldError: React.FC = () => {
  const { error, formMessageId } = useFormField();
  if (!error?.message) return null;
  return (
    <p id={formMessageId} data-slot="field-error" role="alert">
      <TriangleAlert aria-hidden="true" />
      {error.message}
    </p>
  );
};
