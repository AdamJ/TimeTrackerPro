import React, { useId } from "react";
import * as RadioGroup from "@radix-ui/react-radio-group";

interface BillingFieldProps {
  isBillable: boolean;
  onChange: (isBillable: boolean) => void;
}

export const BillingField: React.FC<BillingFieldProps> = ({ isBillable, onChange }) => {
  const labelId = useId();
  return (
    <div data-slot="entity-field">
      <span id={labelId} data-slot="entity-group-label">Billing</span>
      <RadioGroup.Root
        data-slot="billing-switch"
        aria-labelledby={labelId}
        orientation="horizontal"
        value={isBillable ? "yes" : "no"}
        onValueChange={(value) => onChange(value === "yes")}
      >
        <RadioGroup.Item value="yes">Billable</RadioGroup.Item>
        <RadioGroup.Item value="no">Not billable</RadioGroup.Item>
      </RadioGroup.Root>
    </div>
  );
};
