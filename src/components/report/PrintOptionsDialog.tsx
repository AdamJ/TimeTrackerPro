import React, { useId, useState } from "react";
import { Printer } from "lucide-react";
import { FormDialog } from "@/components/FormDialog";
import type { ReportPrintMeta } from "@/components/ReportPrintDocument";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { PRINT_DETAILS, sectionKey } from "@/utils/reportPrint";

interface PrintOptionsDialogProps {
  open: boolean;
  onClose: () => void;
  meta: ReportPrintMeta;
  /** The report's own section headings. */
  sections: string[];
  leftOut: string[];
  onPrint: (leftOut: string[]) => void;
}

/** Picks what goes in the printed report. Mount it anew each time it opens: it reads `leftOut` once. */
export const PrintOptionsDialog: React.FC<PrintOptionsDialogProps> = ({ open, onClose, meta, sections, leftOut, onPrint }) => {
  const id = useId();
  const [draft, setDraft] = useState(leftOut);

  const groups = [
    { name: "Under the title", options: PRINT_DETAILS.filter(({ key }) => meta[key]) },
    { name: "Sections", options: sections.map((heading) => ({ key: sectionKey(heading), label: heading })) },
  ].filter(({ options }) => options.length > 0);

  return (
    <FormDialog
      open={open}
      onClose={onClose}
      title="Print or PDF"
      description="Pick what to include. Your choices are remembered on this device."
      submitLabel="Print"
      submitIcon={<Printer aria-hidden="true" />}
      onSubmit={() => onPrint(draft)}
    >
      {groups.map(({ name, options }) => (
        <fieldset key={name} data-slot="print-options">
          <legend>{name}</legend>
          <div>
            {options.map(({ key, label }) => (
              <div key={key} data-slot="print-option">
                {/* The clear area around the box makes a 44px target. */}
                <Checkbox
                  id={`${id}-${key}`}
                  className="relative block size-5 rounded-[5px] after:absolute after:-inset-3 after:content-['']"
                  checked={!draft.includes(key)}
                  onCheckedChange={(checked) =>
                    setDraft((current) => (checked === true ? current.filter((other) => other !== key) : [...current, key]))
                  }
                />
                <Label htmlFor={`${id}-${key}`}>{label}</Label>
              </div>
            ))}
          </div>
        </fieldset>
      ))}
    </FormDialog>
  );
};
