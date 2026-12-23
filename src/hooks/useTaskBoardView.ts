import { useCallback, useState } from "react";
import type { PlannedTaskStatus } from "@/contexts/TimeTrackingContext";

export type TaskSortOption = "title" | "newest" | "oldest";

const SORT_OPTIONS: TaskSortOption[] = ["title", "newest", "oldest"];

/** How far back completed tasks stay on the board; older ones are hidden, not deleted. */
export type DoneRange = "hide" | "7d" | "30d" | "all";

export const DEFAULT_DONE_RANGE: DoneRange = "30d";

const DONE_RANGES: DoneRange[] = ["hide", "7d", "30d", "all"];

/** Sections inside each status column: none, or one per initiative. */
export type TaskGroupBy = "none" | "initiative";

const GROUP_BY_OPTIONS: TaskGroupBy[] = ["none", "initiative"];

/** Status columns, or one table of every task with multi-select. */
export type TaskViewMode = "board" | "table";

const VIEW_MODES: TaskViewMode[] = ["board", "table"];

/** Badges a board card can show. */
export type CardBadge = "category" | "project" | "initiative" | "client" | "time";

const CARD_BADGES: CardBadge[] = ["category", "project", "initiative", "client", "time"];

export interface TaskBoardFilters {
  project: string;
  client: string;
  category: string;
  /** An initiative id, "unlinked", or "all". */
  initiative: string;
}

/** Initiative filter value for tasks not linked to any (existing) initiative. */
export const UNLINKED_INITIATIVE = "unlinked";

const STATUSES: PlannedTaskStatus[] = ["todo", "in_progress", "blocked", "done"];

export interface TaskBoardViewState {
  viewMode: TaskViewMode;
  sortBy: TaskSortOption;
  filters: TaskBoardFilters;
  /** Status tab shown on phones, where the board is one column at a time. */
  activeStatus: PlannedTaskStatus;
  doneRange: DoneRange;
  groupBy: TaskGroupBy;
  /** Badges left off the cards. Stored as the hidden ones so a badge added later shows by default. */
  hiddenBadges: CardBadge[];
}

const STORAGE_KEY = "timetracker_task_board_view";

export const DEFAULT_FILTERS: TaskBoardFilters = {
  project: "all",
  client: "all",
  category: "all",
  initiative: "all",
};

const DEFAULT_STATE: TaskBoardViewState = {
  viewMode: "board",
  sortBy: "oldest",
  filters: DEFAULT_FILTERS,
  activeStatus: "todo",
  doneRange: DEFAULT_DONE_RANGE,
  groupBy: "none",
  hiddenBadges: [],
};

// Older saves may hold the removed "priority" sort; nothing ever set a
// non-default priority, so it always ordered oldest-first anyway.
function readSortBy(value: unknown): TaskSortOption {
  return SORT_OPTIONS.includes(value as TaskSortOption)
    ? (value as TaskSortOption)
    : DEFAULT_STATE.sortBy;
}

function readActiveStatus(value: unknown): PlannedTaskStatus {
  return STATUSES.includes(value as PlannedTaskStatus)
    ? (value as PlannedTaskStatus)
    : DEFAULT_STATE.activeStatus;
}

function readDoneRange(value: unknown): DoneRange {
  return DONE_RANGES.includes(value as DoneRange)
    ? (value as DoneRange)
    : DEFAULT_STATE.doneRange;
}

function readGroupBy(value: unknown): TaskGroupBy {
  return GROUP_BY_OPTIONS.includes(value as TaskGroupBy)
    ? (value as TaskGroupBy)
    : DEFAULT_STATE.groupBy;
}

function readHiddenBadges(value: unknown): CardBadge[] {
  return Array.isArray(value)
    ? CARD_BADGES.filter((badge) => value.includes(badge))
    : DEFAULT_STATE.hiddenBadges;
}

function readViewMode(value: unknown): TaskViewMode {
  return VIEW_MODES.includes(value as TaskViewMode)
    ? (value as TaskViewMode)
    : DEFAULT_STATE.viewMode;
}

function readState(): TaskBoardViewState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_STATE;
    const parsed = JSON.parse(raw);
    return {
      viewMode: readViewMode(parsed.viewMode),
      sortBy: readSortBy(parsed.sortBy),
      filters: { ...DEFAULT_FILTERS, ...parsed.filters },
      activeStatus: readActiveStatus(parsed.activeStatus),
      doneRange: readDoneRange(parsed.doneRange),
      groupBy: readGroupBy(parsed.groupBy),
      hiddenBadges: readHiddenBadges(parsed.hiddenBadges),
    };
  } catch {
    return DEFAULT_STATE;
  }
}

function writeState(next: TaskBoardViewState) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // localStorage unavailable; view choice won't persist across reloads
  }
}

// View-only state (sort, filter, and mobile status-tab choices for the Task board). Persisted to
// localStorage, never synced to Supabase — this is a per-browser UI
// preference, not app data.
export function useTaskBoardView() {
  const [state, setState] = useState<TaskBoardViewState>(readState);

  const update = useCallback(
    (fn: (prev: TaskBoardViewState) => TaskBoardViewState) => {
      setState((prev) => {
        const next = fn(prev);
        writeState(next);
        return next;
      });
    },
    [],
  );

  const setViewMode = useCallback(
    (viewMode: TaskViewMode) => update((prev) => ({ ...prev, viewMode })),
    [update],
  );

  const setSortBy = useCallback(
    (sortBy: TaskSortOption) => update((prev) => ({ ...prev, sortBy })),
    [update],
  );

  const setActiveStatus = useCallback(
    (activeStatus: PlannedTaskStatus) =>
      update((prev) => ({ ...prev, activeStatus })),
    [update],
  );

  const setDoneRange = useCallback(
    (doneRange: DoneRange) => update((prev) => ({ ...prev, doneRange })),
    [update],
  );

  const setGroupBy = useCallback(
    (groupBy: TaskGroupBy) => update((prev) => ({ ...prev, groupBy })),
    [update],
  );

  const setBadgeVisible = useCallback(
    (badge: CardBadge, visible: boolean) =>
      update((prev) => {
        const others = prev.hiddenBadges.filter((b) => b !== badge);
        return { ...prev, hiddenBadges: visible ? others : [...others, badge] };
      }),
    [update],
  );

  const setFilters = useCallback(
    (changes: Partial<TaskBoardFilters>) =>
      update((prev) => ({ ...prev, filters: { ...prev.filters, ...changes } })),
    [update],
  );

  const setFilter = useCallback(
    (key: keyof TaskBoardFilters, value: string) => setFilters({ [key]: value }),
    [setFilters],
  );

  const clearFilters = useCallback(
    () => update((prev) => ({ ...prev, filters: DEFAULT_FILTERS })),
    [update],
  );

  const hasActiveFilters =
    state.filters.project !== "all" ||
    state.filters.client !== "all" ||
    state.filters.category !== "all" ||
    state.filters.initiative !== "all";

  return {
    viewMode: state.viewMode,
    sortBy: state.sortBy,
    filters: state.filters,
    activeStatus: state.activeStatus,
    doneRange: state.doneRange,
    groupBy: state.groupBy,
    hiddenBadges: state.hiddenBadges,
    hasActiveFilters,
    setViewMode,
    setSortBy,
    setActiveStatus,
    setDoneRange,
    setGroupBy,
    setBadgeVisible,
    setFilter,
    setFilters,
    clearFilters,
  };
}
