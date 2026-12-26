import React from "react";
import { TriangleAlert } from "lucide-react";
import { useFormField } from "@/components/ui/form";

/** An error in words, with a sign, so it never depends on color alone. Nothing without a message. */
export const FieldMessage: React.FC<{ id: string; children?: string }> = ({ id, children }) =>
  children ? (
    <p id={id} data-slot="field-error" role="alert">
      <TriangleAlert aria-hidden="true" />
      {children}
    </p>
  ) : null;

/** The error of the react-hook-form field it sits in. */
export const FieldError: React.FC = () => {
  const { error, formMessageId } = useFormField();
  return <FieldMessage id={formMessageId}>{error?.message}</FieldMessage>;
};
