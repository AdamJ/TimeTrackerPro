import React, { useRef } from "react";
import { ListFilter, X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { ResponsiveSelect } from "@/components/ui/responsive-select";
import type { Project } from "@/contexts/TimeTrackingContext";
import type { TaskCategory } from "@/config/categories";
import { ALL_DATES, CUSTOM_DATES, formatMonth, type ArchivePeriod, type DateRange } from "@/utils/archiveUtils";

/** A project name and a category id. Empty means any. */
export interface ArchiveFilters {
  project: string;
  category: string;
}

interface ArchiveControlsProps {
  months: string[];
  period: ArchivePeriod;
  onPeriodChange: (period: ArchivePeriod) => void;
  range: DateRange;
  onRangeChange: (range: DateRange) => void;
  filters: ArchiveFilters;
  onFiltersChange: (filters: ArchiveFilters) => void;
  projects: Project[];
  categories: TaskCategory[];
  shownCount: number;
  totalCount: number;
}

const ANY = "all";

/** The bar above the archive: which dates, and a Filter menu for project and category. */
export const ArchiveControls: React.FC<ArchiveControlsProps> = ({
  months,
  period,
  onPeriodChange,
  range,
  onRangeChange,
  filters,
  onFiltersChange,
  projects,
  categories,
  shownCount,
  totalCount,
}) => {
  const fields = [
    {
      key: "project" as const,
      name: "Project",
      all: "All projects",
      options: projects.map((p) => ({ value: p.name, label: p.name })),
    },
    {
      key: "category" as const,
      name: "Category",
      all: "All categories",
      options: categories.map((c) => ({ value: c.id, label: c.name })),
    },
  ];
  const chips = fields
    .filter((field) => filters[field.key])
    .map((field) => ({
      key: field.key,
      text: `${field.name}: ${field.options.find((o) => o.value === filters[field.key])?.label ?? filters[field.key]}`,
    }));

  // Removing a filter also removes the button that did it, so focus moves to
  // something that stays.
  const filterButtonRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  return (
    <div data-slot="archive-controls">
      <ResponsiveSelect
        aria-label="Dates"
        value={period}
        onValueChange={onPeriodChange}
        options={[
          ...months.map((month) => ({ value: month, label: formatMonth(month) })),
          { value: ALL_DATES, label: "All dates" },
          { value: CUSTOM_DATES, label: "Custom dates" },
        ]}
        className="h-11 w-auto gap-2 rounded-[12px] border-border bg-card px-3.5 font-medium max-md:flex-1"
      />
      <Popover>
        <PopoverTrigger asChild>
          <Button ref={filterButtonRef} type="button" variant="outline" className="h-11 border px-3.5 max-md:flex-1">
            <ListFilter aria-hidden="true" />
            Filter
            {chips.length > 0 && (
              <Badge variant="secondary" className="tabular-nums">
                {chips.length} <span className="sr-only">active</span>
              </Badge>
            )}
          </Button>
        </PopoverTrigger>
        <PopoverContent align="start" className="w-80 max-w-[calc(100vw-2rem)] p-4" aria-label="Filter days">
          <div ref={panelRef} tabIndex={-1} className="flex flex-col gap-3 outline-hidden">
            {fields.map((field) => (
              <div key={field.key} className="space-y-1">
                <Label htmlFor={`archive-filter-${field.key}`}>{field.name}</Label>
                <ResponsiveSelect
                  id={`archive-filter-${field.key}`}
                  value={filters[field.key] || ANY}
                  onValueChange={(value) => onFiltersChange({ ...filters, [field.key]: value === ANY ? "" : value })}
                  options={[{ value: ANY, label: field.all }, ...field.options]}
                  className="w-full"
                />
              </div>
            ))}
            <div className="flex min-h-9 items-center justify-between gap-2 pointer-coarse:min-h-11">
              <p className="text-muted-foreground">
                Showing {shownCount} of {totalCount}
              </p>
              {chips.length > 0 && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    onFiltersChange({ project: "", category: "" });
                    panelRef.current?.focus();
                  }}
                >
                  Clear all
                </Button>
              )}
            </div>
          </div>
        </PopoverContent>
      </Popover>
      {period === CUSTOM_DATES && (
        <div data-slot="archive-range">
          <div>
            <Label htmlFor="archive-from">From</Label>
            <Input
              id="archive-from"
              type="date"
              className="h-11 md:w-40"
              max={range.to || undefined}
              value={range.from}
              onChange={(e) => onRangeChange({ ...range, from: e.target.value })}
            />
          </div>
          <div>
            <Label htmlFor="archive-to">To</Label>
            <Input
              id="archive-to"
              type="date"
              className="h-11 md:w-40"
              min={range.from || undefined}
              value={range.to}
              onChange={(e) => onRangeChange({ ...range, to: e.target.value })}
            />
          </div>
        </div>
      )}
      {chips.length > 0 && (
        <div className="hidden flex-wrap items-center gap-2 md:flex">
          {chips.map((chip) => (
            <Button
              key={chip.key}
              type="button"
              variant="secondary"
              className="h-11"
              aria-label={`Remove filter ${chip.text}`}
              onClick={() => {
                onFiltersChange({ ...filters, [chip.key]: "" });
                filterButtonRef.current?.focus();
              }}
            >
              <span className="max-w-48 truncate">{chip.text}</span>
              <X className="h-3 w-3" aria-hidden="true" />
            </Button>
          ))}
        </div>
      )}
      <p className="sr-only" aria-live="polite">
        Showing {shownCount} of {totalCount} archived days
      </p>
    </div>
  );
};
