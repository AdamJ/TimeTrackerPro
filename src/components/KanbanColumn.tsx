import React, { useState } from "react";
import { PlannedTask, PlannedTaskStatus } from "@/contexts/TimeTrackingContext";
import type { CardBadge } from "@/hooks/useTaskBoardView";
import { PlannedTaskCard } from "@/components/PlannedTaskCard";
import { StatusSign } from "@/components/StatusSign";
import { PlannedTaskDialog } from "@/components/PlannedTaskDialog";
import { Button } from "@/components/ui/button";
import { Plus } from "lucide-react";

export interface KanbanTaskGroup {
  key: string;
  label: string;
  tasks: PlannedTask[];
}

interface KanbanColumnProps {
  status: PlannedTaskStatus;
  title: string;
  tasks: PlannedTask[];
  isDayStarted: boolean;
  isDayStale: boolean;
  emptyMessage?: string;
  /** Tasks left out of this column by the board's completed-task range. */
  hiddenCount?: number;
  onShowAll?: () => void;
  /** When given, cards are shown in these labelled sections instead of one list. */
  groups?: KanbanTaskGroup[];
  /** Badges the user chose to leave off the cards. */
  hiddenBadges?: CardBadge[];
}

/** One status on the board. Styled in `src/styles/tasks.css`. */
export const KanbanColumn: React.FC<KanbanColumnProps> = ({
  status,
  title,
  tasks,
  isDayStarted,
  isDayStale,
  emptyMessage = "No tasks",
  hiddenCount = 0,
  onShowAll,
  groups,
  hiddenBadges,
}) => {
  const renderCards = (list: PlannedTask[]) =>
    list.map((task) => (
      <PlannedTaskCard
        key={task.id}
        task={task}
        isDayStarted={isDayStarted}
        isDayStale={isDayStale}
        hiddenBadges={hiddenBadges}
      />
    ));

  const [showAddSheet, setShowAddSheet] = useState(false);

  return (
    <>
      <section data-slot="board-column" aria-label={title}>
        <h2 data-slot="board-column-title">
          <StatusSign status={status} />
          {title}
          <span data-slot="board-column-count">
            {tasks.length}
            <span className="sr-only"> {tasks.length === 1 ? "task" : "tasks"}</span>
          </span>
        </h2>

        {tasks.length === 0 ? (
          <p data-slot="board-empty">{emptyMessage}</p>
        ) : groups ? (
          groups.map((group) => (
            <section key={group.key} data-slot="board-group" aria-label={`${title}: ${group.label}`}>
              <h3 data-slot="board-group-title">
                <span>{group.label}</span>
                <span className="tabular-nums">{group.tasks.length}</span>
              </h3>
              <ul>{renderCards(group.tasks)}</ul>
            </section>
          ))
        ) : (
          <ul>{renderCards(tasks)}</ul>
        )}

        <div data-slot="board-column-foot">
          <Button
            variant="ghost"
            onClick={() => setShowAddSheet(true)}
            aria-label={`Add task to ${title}`}
            className="h-11 px-3 text-primary"
          >
            <Plus aria-hidden="true" />
            Add task
          </Button>
          {hiddenCount > 0 && onShowAll && (
            <Button
              variant="link"
              onClick={onShowAll}
              className="h-11 px-3 font-medium text-muted-foreground underline"
            >
              Show {hiddenCount} hidden {hiddenCount === 1 ? "task" : "tasks"}
            </Button>
          )}
        </div>
      </section>

      <PlannedTaskDialog
        isOpen={showAddSheet}
        onClose={() => setShowAddSheet(false)}
        defaultStatus={status}
      />
    </>
  );
};
