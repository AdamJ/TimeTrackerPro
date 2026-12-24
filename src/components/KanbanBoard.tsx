import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Initiative, PlannedTask, PlannedTaskStatus } from "@/contexts/TimeTrackingContext";
import { useTimeTracking } from "@/hooks/useTimeTracking";
import {
  DoneRange,
  TaskBoardFilters,
  TaskSortOption,
  UNLINKED_INITIATIVE,
  useTaskBoardView,
} from "@/hooks/useTaskBoardView";
import { resolveTaskInitiative } from "@/utils/progressUtils";
import { KanbanColumn, type KanbanTaskGroup } from "@/components/KanbanColumn";
import { TaskTable } from "@/components/TaskTable";
import {
  FilterOption,
  KanbanBoardControls,
} from "@/components/KanbanBoardControls";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { cn } from "@/lib/util";
import { useIsMobile } from "@/hooks/use-mobile";
import { useHorizontalSwipe } from "@/hooks/useHorizontalSwipe";

const COLUMNS: { status: PlannedTaskStatus; title: string }[] = [
  { status: "todo", title: "To Do" },
  { status: "in_progress", title: "In Progress" },
  { status: "blocked", title: "Blocked" },
  { status: "done", title: "Done" },
];

function matchesInitiativeFilter(task: PlannedTask, filter: string, initiatives: Initiative[]): boolean {
  if (filter === "all") return true;
  const linked = resolveTaskInitiative(task, initiatives);
  return filter === UNLINKED_INITIATIVE ? !linked : linked?.id === filter;
}

function uniqueValues(values: (string | undefined)[]): string[] {
  return Array.from(new Set(values.filter((v): v is string => !!v)));
}

function toFilterOptions(
  values: string[],
  getLabel: (value: string) => string = (value) => value,
): FilterOption[] {
  return values
    .map((value) => ({ value, label: getLabel(value) }))
    .sort((a, b) => a.label.localeCompare(b.label));
}

const DONE_RANGE_DAYS: Record<DoneRange, number> = {
  hide: 0,
  "7d": 7,
  "30d": 30,
  all: Infinity,
};

// Tasks carry no completion timestamp, so the last update stands in for it: a
// task moved to Done isn't touched again unless someone edits it. An unreadable
// date counts as recent so a bad value never makes a task vanish.
function isHiddenByDoneRange(task: PlannedTask, range: DoneRange, now: number) {
  if (task.status !== "done" || range === "all") return false;
  if (range === "hide") return true;
  const updated = Date.parse(task.updatedAt);
  if (Number.isNaN(updated)) return false;
  return now - updated > DONE_RANGE_DAYS[range] * 86_400_000;
}

function sortTasks(tasks: PlannedTask[], sortBy: TaskSortOption) {
  const sorted = [...tasks];
  switch (sortBy) {
    case "title":
      return sorted.sort((a, b) => a.title.localeCompare(b.title));
    case "newest":
      return sorted.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    default:
      return sorted.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  }
}

const NO_INITIATIVE_KEY = "none";

/**
 * Sections for one column, one per initiative (by name), then tasks with no
 * initiative last. Each section keeps the column's sort order.
 */
function groupByInitiative(tasks: PlannedTask[], initiatives: Initiative[]): KanbanTaskGroup[] {
  const groups = new Map<string, KanbanTaskGroup>();
  for (const task of tasks) {
    const initiative = resolveTaskInitiative(task, initiatives);
    const key = initiative?.id ?? NO_INITIATIVE_KEY;
    if (!groups.has(key)) {
      groups.set(key, { key, label: initiative?.name ?? "No initiative", tasks: [] });
    }
    groups.get(key)!.tasks.push(task);
  }
  return [...groups.values()].sort((a, b) => {
    if (a.key === NO_INITIATIVE_KEY) return 1;
    if (b.key === NO_INITIATIVE_KEY) return -1;
    return a.label.localeCompare(b.label);
  });
}

export const KanbanBoard: React.FC = () => {
  const { plannedTasks, categories, clients, initiatives, projects, loading, isDayStarted, isDayStale } =
    useTimeTracking();
  const isMobile = useIsMobile();
  const {
    viewMode,
    setViewMode,
    sortBy,
    filters,
    activeStatus,
    doneRange,
    groupBy,
    setGroupBy,
    hiddenBadges,
    setBadgeVisible,
    setActiveStatus,
    hasActiveFilters,
    setSortBy,
    setDoneRange,
    setFilter,
    setFilters,
    clearFilters,
  } = useTaskBoardView();

  const projectOptions = useMemo(
    () => toFilterOptions(uniqueValues(plannedTasks.map((t) => t.project))),
    [plannedTasks],
  );
  const clientOptions = useMemo(
    () =>
      toFilterOptions(uniqueValues(plannedTasks.map((t) => t.client)), (name) =>
        clients.some((c) => c.name === name && c.archived) ? `${name} (archived)` : name,
      ),
    [plannedTasks, clients],
  );
  const categoryOptions = useMemo(
    () =>
      toFilterOptions(
        uniqueValues(plannedTasks.map((t) => t.category)),
        (id) => categories.find((c) => c.id === id)?.name ?? id,
      ),
    [plannedTasks, categories],
  );

  // Initiatives that have linked tasks, narrowed to the project filter, plus
  // "Unlinked" for sweeping loose tasks into initiatives.
  const initiativeOptions = useMemo(() => {
    const projectName = (id: string) => projects.find((p) => p.id === id)?.name;
    const linkedIds = new Set(
      plannedTasks.map((t) => resolveTaskInitiative(t, initiatives)?.id).filter(Boolean),
    );
    const options = initiatives
      .filter((i) => linkedIds.has(i.id))
      .filter((i) => filters.project === "all" || projectName(i.projectId) === filters.project)
      .map((i) => ({ value: i.id, label: i.name }))
      .sort((a, b) => a.label.localeCompare(b.label));
    const hasUnlinked = plannedTasks.some(
      (t) =>
        (filters.project === "all" || t.project === filters.project) &&
        !resolveTaskInitiative(t, initiatives),
    );
    return hasUnlinked
      ? [{ value: UNLINKED_INITIATIVE, label: "Unlinked" }, ...options]
      : options;
  }, [plannedTasks, initiatives, projects, filters.project]);

  // A saved filter can outlive the last task that matched it (task deleted,
  // project renamed). Drop it so the board doesn't silently show nothing.
  useEffect(() => {
    if (loading) return;
    const optionsByKey: Record<keyof TaskBoardFilters, FilterOption[]> = {
      project: projectOptions,
      client: clientOptions,
      category: categoryOptions,
      initiative: initiativeOptions,
    };
    const stale: Partial<TaskBoardFilters> = {};
    (Object.keys(optionsByKey) as (keyof TaskBoardFilters)[]).forEach((key) => {
      const value = filters[key];
      if (value !== "all" && !optionsByKey[key].some((o) => o.value === value)) {
        stale[key] = "all";
      }
    });
    if (Object.keys(stale).length > 0) setFilters(stale);
  }, [loading, filters, projectOptions, clientOptions, categoryOptions, initiativeOptions, setFilters]);

  const matchingTasks = useMemo(
    () =>
      plannedTasks.filter(
        (t) =>
          (filters.project === "all" || t.project === filters.project) &&
          (filters.client === "all" || t.client === filters.client) &&
          (filters.category === "all" || t.category === filters.category) &&
          matchesInitiativeFilter(t, filters.initiative, initiatives),
      ),
    [plannedTasks, filters, initiatives],
  );

  const { visibleTasks, hiddenDoneCount } = useMemo(() => {
    const now = Date.now();
    const visible = matchingTasks.filter(
      (t) => !isHiddenByDoneRange(t, doneRange, now),
    );
    return {
      visibleTasks: visible,
      hiddenDoneCount: matchingTasks.length - visible.length,
    };
  }, [matchingTasks, doneRange]);

  const tasksByStatus = (status: PlannedTaskStatus) =>
    sortTasks(visibleTasks.filter((t) => t.status === status), sortBy);
  const groupsByStatus = (status: PlannedTaskStatus) =>
    groupBy === "initiative" ? groupByInitiative(tasksByStatus(status), initiatives) : undefined;

  // Phones show one status column at a time (remembered across visits); a
  // horizontal swipe on the column steps to the neighbouring status.
  const activeIndex = COLUMNS.findIndex((c) => c.status === activeStatus);
  const goToColumn = useCallback(
    (index: number) => {
      const target = COLUMNS[index];
      if (target) setActiveStatus(target.status);
    },
    [setActiveStatus],
  );
  // Direction of the last tab change, so the new column slides in from the side
  // the user is heading towards. 0 until the first change, so nothing animates
  // on page load. Adjusting state during render is React's pattern for this.
  const [previousIndex, setPreviousIndex] = useState(activeIndex);
  const [slideDirection, setSlideDirection] = useState<-1 | 0 | 1>(0);
  if (previousIndex !== activeIndex) {
    setPreviousIndex(activeIndex);
    setSlideDirection(activeIndex > previousIndex ? 1 : -1);
  }
  const swipeHandlers = useHorizontalSwipe({
    onSwipeLeft: () => goToColumn(activeIndex + 1),
    onSwipeRight: () => goToColumn(activeIndex - 1),
  });

  const filteredOutEverything =
    hasActiveFilters && matchingTasks.length === 0 && plannedTasks.length > 0;

  const controls = (
    <KanbanBoardControls
      viewMode={viewMode}
      onViewModeChange={setViewMode}
      sortBy={sortBy}
      doneRange={doneRange}
      groupBy={groupBy}
      hiddenBadges={hiddenBadges}
      filters={filters}
      projectOptions={projectOptions}
      clientOptions={clientOptions}
      categoryOptions={categoryOptions}
      initiativeOptions={initiativeOptions}
      visibleCount={visibleTasks.length}
      totalCount={plannedTasks.length}
      onSortChange={setSortBy}
      onDoneRangeChange={setDoneRange}
      onGroupByChange={setGroupBy}
      onBadgeVisibleChange={setBadgeVisible}
      onFilterChange={setFilter}
      onClearFilters={clearFilters}
    />
  );

  const filteredOutBanner = filteredOutEverything && (
    <div
      role="status"
      className="flex flex-wrap items-center justify-between gap-2 mb-4 rounded-lg border border-dashed border-border px-4 py-3 text-sm text-muted-foreground"
    >
      <span>No tasks match the current filters.</span>
      <Button variant="outline" size="sm" onClick={clearFilters}>
        Clear filters
      </Button>
    </div>
  );

  const emptyMessage = hasActiveFilters ? "No matching tasks" : "No tasks";

  if (viewMode === "table") {
    return (
      <>
        {controls}
        {filteredOutBanner}
        <TaskTable
          tasks={sortTasks(visibleTasks, sortBy)}
          emptyMessage={emptyMessage}
          hiddenDoneCount={hiddenDoneCount}
          onShowAllDone={() => setDoneRange("all")}
        />
      </>
    );
  }

  if (isMobile) {
    return (
      <Tabs
        value={activeStatus}
        onValueChange={(value) => setActiveStatus(value as PlannedTaskStatus)}
      >
        {controls}
        <TabsList
          aria-label="Task status"
          className="mb-4 grid h-auto w-full grid-cols-[1fr_1.25fr_1fr_1fr] gap-[3px] rounded-(--button-radius) border bg-transparent p-0.5"
        >
          {COLUMNS.map(({ status, title }) => (
            <TabsTrigger
              key={status}
              value={status}
              className="min-h-13 flex-col whitespace-normal rounded-[9px] px-1 py-1 text-center text-sm font-semibold leading-tight data-[state=active]:bg-foreground data-[state=active]:text-background data-[state=active]:shadow-none"
            >
              <span>{title}</span>
              <span className="font-medium tabular-nums">{tasksByStatus(status).length}</span>
            </TabsTrigger>
          ))}
        </TabsList>
        {filteredOutBanner}
        {/* pan-y hands horizontal gestures to the swipe handlers; the min height
            keeps a near-empty column easy to swipe. */}
        <div className="min-h-[50svh] touch-pan-y overflow-x-clip" {...swipeHandlers}>
          {COLUMNS.map(({ status, title }) => (
            <TabsContent
              key={status}
              value={status}
              className={cn(
                "mt-0",
                slideDirection !== 0 &&
                  "animate-in fade-in-0 duration-200 ease-out motion-reduce:animate-none",
                slideDirection === 1 && "slide-in-from-right-8",
                slideDirection === -1 && "slide-in-from-left-8",
              )}
            >
              <div data-slot="task-sheet">
                <KanbanColumn
                  status={status}
                  title={title}
                  tasks={tasksByStatus(status)}
                  isDayStarted={isDayStarted}
                  isDayStale={isDayStale}
                  emptyMessage={emptyMessage}
                  hiddenCount={status === "done" ? hiddenDoneCount : 0}
                  onShowAll={() => setDoneRange("all")}
                  groups={groupsByStatus(status)}
                  hiddenBadges={hiddenBadges}
                />
              </div>
            </TabsContent>
          ))}
        </div>
      </Tabs>
    );
  }

  return (
    <>
      {controls}
      {filteredOutBanner}
      <div data-slot="task-sheet">
        <div data-slot="board-columns">
          {COLUMNS.map(({ status, title }) => (
            <KanbanColumn
              key={status}
              status={status}
              title={title}
              tasks={tasksByStatus(status)}
              isDayStarted={isDayStarted}
              isDayStale={isDayStale}
              emptyMessage={emptyMessage}
              hiddenCount={status === "done" ? hiddenDoneCount : 0}
              onShowAll={() => setDoneRange("all")}
              groups={groupsByStatus(status)}
              hiddenBadges={hiddenBadges}
            />
          ))}
        </div>
      </div>
    </>
  );
};
