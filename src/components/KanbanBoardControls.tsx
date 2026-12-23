import React, { useRef } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  ResponsiveSelect,
  ResponsiveSelectOption,
} from "@/components/ui/responsive-select";
import { ArrowUpDown, ListFilter, SlidersHorizontal, SquareKanban, Table2, X, type LucideIcon } from "lucide-react";
import { Label } from "@/components/ui/label";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  CardBadge,
  DEFAULT_DONE_RANGE,
  DoneRange,
  TaskBoardFilters,
  TaskGroupBy,
  TaskSortOption,
  TaskViewMode,
} from "@/hooks/useTaskBoardView";

const SORT_OPTIONS: ResponsiveSelectOption[] = [
  { value: "oldest", label: "Oldest first" },
  { value: "newest", label: "Newest first" },
  { value: "title", label: "Title (A–Z)" },
];

const DONE_RANGE_OPTIONS: ResponsiveSelectOption[] = [
  { value: "7d", label: "Last 7 days" },
  { value: "30d", label: "Last 30 days" },
  { value: "all", label: "All" },
  { value: "hide", label: "Hidden" },
];

const GROUP_BY_OPTIONS: ResponsiveSelectOption[] = [
  { value: "none", label: "None" },
  { value: "initiative", label: "Initiative" },
];

const BADGE_OPTIONS: { value: CardBadge; label: string }[] = [
  { value: "category", label: "Category" },
  { value: "project", label: "Project" },
  { value: "initiative", label: "Initiative" },
  { value: "client", label: "Client" },
  { value: "time", label: "Time tracked" },
];

export interface FilterOption {
  value: string;
  label: string;
}

const VIEWS: { mode: TaskViewMode; label: string; icon: LucideIcon }[] = [
  { mode: "board", label: "Board", icon: SquareKanban },
  { mode: "table", label: "Table", icon: Table2 },
];

interface KanbanBoardControlsProps {
  viewMode: TaskViewMode;
  onViewModeChange: (value: TaskViewMode) => void;
  sortBy: TaskSortOption;
  doneRange: DoneRange;
  groupBy: TaskGroupBy;
  hiddenBadges: CardBadge[];
  filters: TaskBoardFilters;
  projectOptions: FilterOption[];
  clientOptions: FilterOption[];
  categoryOptions: FilterOption[];
  initiativeOptions: FilterOption[];
  visibleCount: number;
  totalCount: number;
  onSortChange: (value: TaskSortOption) => void;
  onDoneRangeChange: (value: DoneRange) => void;
  onGroupByChange: (value: TaskGroupBy) => void;
  onBadgeVisibleChange: (badge: CardBadge, visible: boolean) => void;
  onFilterChange: (key: keyof TaskBoardFilters, value: string) => void;
  onClearFilters: () => void;
}

function withAll(options: FilterOption[], allLabel: string): ResponsiveSelectOption[] {
  return [{ value: "all", label: allLabel }, ...options];
}

export const KanbanBoardControls: React.FC<KanbanBoardControlsProps> = ({
  viewMode,
  onViewModeChange,
  sortBy,
  doneRange,
  groupBy,
  hiddenBadges,
  filters,
  projectOptions,
  clientOptions,
  categoryOptions,
  initiativeOptions,
  visibleCount,
  totalCount,
  onSortChange,
  onDoneRangeChange,
  onGroupByChange,
  onBadgeVisibleChange,
  onFilterChange,
  onClearFilters,
}) => {
  const fields: { key: keyof TaskBoardFilters; name: string; all: string; options: FilterOption[] }[] = [
    { key: "project", name: "Project", all: "All projects", options: projectOptions },
    { key: "client", name: "Client", all: "All clients", options: clientOptions },
    { key: "category", name: "Category", all: "All categories", options: categoryOptions },
    { key: "initiative", name: "Initiative", all: "All initiatives", options: initiativeOptions },
  ];
  const chips = fields
    .filter((f) => filters[f.key] !== "all")
    .map((f) => ({
      key: f.key as string,
      text: `${f.name}: ${f.options.find((o) => o.value === filters[f.key])?.label ?? filters[f.key]}`,
      remove: () => onFilterChange(f.key, "all"),
    }));
  if (doneRange !== DEFAULT_DONE_RANGE) {
    chips.push({
      key: "done",
      text: `Done: ${String(DONE_RANGE_OPTIONS.find((o) => o.value === doneRange)?.label).toLowerCase()}`,
      remove: () => onDoneRangeChange(DEFAULT_DONE_RANGE),
    });
  }

  // Removing a filter also removes the button that did it, so focus moves to
  // something that stays instead of being lost.
  const filterButtonRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  // The table can't be grouped, so there the menu holds only the sort.
  const displayLabel = viewMode === "table" ? "Sort" : "Display";
  const DisplayIcon = viewMode === "table" ? ArrowUpDown : SlidersHorizontal;

  const clearAll = () => {
    onClearFilters();
    onDoneRangeChange(DEFAULT_DONE_RANGE);
    panelRef.current?.focus();
  };

  return (
    <div className="mb-4 flex flex-wrap items-center gap-2">
      <Popover>
        <PopoverTrigger asChild>
          <Button ref={filterButtonRef} type="button" variant="outline" size="sm">
            <ListFilter className="h-4 w-4" aria-hidden="true" />
            Filter
            {/* Phones have no room for the chips, so the count says filters are on. */}
            {chips.length > 0 && (
              <Badge variant="secondary" className="tabular-nums">
                {chips.length}{" "}
                <span className="sr-only">active</span>
              </Badge>
            )}
          </Button>
        </PopoverTrigger>
        <PopoverContent align="start" className="w-80 max-w-[calc(100vw-2rem)] p-4" aria-label="Filter tasks">
          <div ref={panelRef} tabIndex={-1} className="flex flex-col gap-3 outline-hidden">
            {fields.map((f) => (
              <div key={f.key} className="space-y-1">
                <Label htmlFor={`filter-${f.key}`}>{f.name}</Label>
                <ResponsiveSelect
                  id={`filter-${f.key}`}
                  value={filters[f.key]}
                  onValueChange={(value) => onFilterChange(f.key, value)}
                  options={withAll(f.options, f.all)}
                  className="w-full"
                />
              </div>
            ))}
            <div className="space-y-1">
              <Label htmlFor="filter-done">Completed tasks</Label>
              <ResponsiveSelect
                id="filter-done"
                value={doneRange}
                onValueChange={(value) => onDoneRangeChange(value as DoneRange)}
                options={DONE_RANGE_OPTIONS}
                className="w-full"
              />
            </div>
            <div className="flex min-h-9 items-center justify-between gap-2 pointer-coarse:min-h-11">
              <p className="text-muted-foreground">
                Showing {visibleCount} of {totalCount}
              </p>
              {chips.length > 0 && (
                <Button type="button" variant="ghost" size="sm" onClick={clearAll}>
                  Clear all
                </Button>
              )}
            </div>
          </div>
        </PopoverContent>
      </Popover>
      <p className="sr-only" aria-live="polite">
        {chips.length > 0 && `Showing ${visibleCount} of ${totalCount} tasks`}
      </p>
      <div className="hidden flex-1 flex-wrap items-center gap-2 md:flex">
        {chips.map((chip) => (
          <Button
            key={chip.key}
            type="button"
            variant="secondary"
            size="sm"
            aria-label={`Remove filter ${chip.text}`}
            onClick={() => {
              chip.remove();
              filterButtonRef.current?.focus();
            }}
          >
            <span className="max-w-48 truncate">{chip.text}</span>
            <X className="h-3 w-3" aria-hidden="true" />
          </Button>
        ))}
      </div>
      <div className="ml-auto flex items-center gap-2">
        <Popover>
          <PopoverTrigger asChild>
            <Button type="button" variant="outline" size="sm">
              <DisplayIcon className="h-4 w-4" aria-hidden="true" />
              {displayLabel}
            </Button>
          </PopoverTrigger>
          <PopoverContent align="end" className="w-64 gap-3 p-4" aria-label={`${displayLabel} options`}>
            <div className="space-y-1">
              <Label htmlFor="display-sort">Sort by</Label>
              <ResponsiveSelect
                id="display-sort"
                value={sortBy}
                onValueChange={(value) => onSortChange(value as TaskSortOption)}
                options={SORT_OPTIONS}
                className="w-full"
              />
            </div>
            {viewMode === "board" && (
              <>
                <div className="space-y-1">
                  <Label htmlFor="display-group">Group by</Label>
                  <ResponsiveSelect
                    id="display-group"
                    value={groupBy}
                    onValueChange={(value) => onGroupByChange(value as TaskGroupBy)}
                    options={GROUP_BY_OPTIONS}
                    className="w-full"
                  />
                </div>
                <div role="group" aria-labelledby="display-badges" className="space-y-1">
                  <p id="display-badges" className="font-medium">
                    Show on cards
                  </p>
                  {BADGE_OPTIONS.map(({ value, label }) => (
                    <div key={value} className="flex items-center gap-2">
                      <Checkbox
                        id={`display-badge-${value}`}
                        checked={!hiddenBadges.includes(value)}
                        onCheckedChange={(checked) => onBadgeVisibleChange(value, checked === true)}
                      />
                      <Label
                        htmlFor={`display-badge-${value}`}
                        className="flex min-h-8 flex-1 items-center font-normal pointer-coarse:min-h-11"
                      >
                        {label}
                      </Label>
                    </div>
                  ))}
                </div>
              </>
            )}
          </PopoverContent>
        </Popover>
        <div role="group" aria-label="View" className="flex gap-1">
          {VIEWS.map(({ mode, label, icon: Icon }) => (
            <Button
              key={mode}
              type="button"
              size="sm"
              variant={viewMode === mode ? "secondary" : "ghost"}
              aria-pressed={viewMode === mode}
              onClick={() => onViewModeChange(mode)}
            >
              <Icon className="h-4 w-4" aria-hidden="true" />
              <span className="sr-only sm:not-sr-only">{label}</span>
            </Button>
          ))}
        </div>
      </div>
    </div>
  );
};
