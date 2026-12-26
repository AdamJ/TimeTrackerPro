import React, { useState } from "react";
import { MarkdownDisplay } from "@/components/MarkdownDisplay";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/util";

interface MarkdownFieldProps {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  /** Height in lines. Not a min-height class, which `public/pwa.css` beats. */
  rows?: number;
  autoFocus?: boolean;
  /** For the box, both while writing and in the preview. */
  className?: string;
}

/**
 * Text that takes Markdown, with a link that swaps the box for a preview and
 * back. Use it for every description and note, so they all work the same.
 */
export const MarkdownField: React.FC<MarkdownFieldProps> = ({
  id,
  label,
  value,
  onChange,
  placeholder,
  rows = 4,
  autoFocus,
  className,
}) => {
  const [isPreviewing, setIsPreviewing] = useState(false);
  const noun = label.toLowerCase();

  return (
    <div data-slot="entity-field" className="space-y-1.5">
      <div data-slot="entity-field-label">
        <Label htmlFor={id}>{label}</Label>
        <button type="button" data-slot="entity-field-link" onClick={() => setIsPreviewing((previewing) => !previewing)}>
          {isPreviewing ? "Edit" : "Preview"} <span className="sr-only">{noun}</span>
        </button>
      </div>
      {isPreviewing ? (
        <div data-slot="markdown-preview" className={className} style={{ minHeight: `calc(${rows}lh + 1.25rem)` }}>
          {value.trim() ? (
            <MarkdownDisplay content={value} />
          ) : (
            <p className="text-muted-foreground">Nothing to preview</p>
          )}
        </div>
      ) : (
        <Textarea
          id={id}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          rows={rows}
          // Set only where opening the field is what the button before it was for.
          autoFocus={autoFocus}
          className={cn("min-h-0", className)}
        />
      )}
    </div>
  );
};
