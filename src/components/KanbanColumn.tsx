import React, { useState } from "react";
import { PlannedTask, PlannedTaskStatus } from "@/contexts/TimeTrackingContext";
import type { CardBadge } from "@/hooks/useTaskBoardView";
import { PlannedTaskCard } from "@/components/PlannedTaskCard";
import { PlannedTaskDialog } from "@/components/PlannedTaskDialog";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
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

const COLUMN_BADGE_COLORS: Record<PlannedTaskStatus, string> = {
  todo: "bg-muted text-muted-foreground border-border/40",
  in_progress: "bg-chart-1/15 text-foreground border-chart-1/40",
  done: "bg-chart-2/15 text-chart-2 border-chart-2/40",
  blocked: "bg-destructive/10 text-destructive border-destructive/40",
};

const COLUMN_BG_COLOR: Record<PlannedTaskStatus, string> = {
  todo: "bg-muted/40",
  in_progress: "bg-chart-1/10",
  done: "bg-chart-2/10",
  blocked: "bg-chart-5/10",
};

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
      <Card className={`flex flex-col h-full ${COLUMN_BG_COLOR[status]}`}>
        <CardHeader className="pb-2 pt-3 px-3">
          <CardTitle className="flex items-center justify-between text-sm font-semibold">
            <span className="text-foreground">{title}</span>
            <Badge
              variant="outline"
              aria-label={`${tasks.length} ${tasks.length === 1 ? "task" : "tasks"}`}
              className={COLUMN_BADGE_COLORS[status]}
            >
              {tasks.length}
            </Badge>
          </CardTitle>
        </CardHeader>

        <CardContent className="flex-1 space-y-2 px-3 pb-3 overflow-y-auto">
          {groups
            ? groups.map((group) => (
                <section key={group.key} aria-label={`${title}: ${group.label}`} className="space-y-2">
                  <h3 className="flex items-center justify-between gap-2 pt-1 text-xs font-medium text-muted-foreground">
                    <span className="truncate">{group.label}</span>
                    <span className="tabular-nums">{group.tasks.length}</span>
                  </h3>
                  {renderCards(group.tasks)}
                </section>
              ))
            : renderCards(tasks)}

          <Button
            variant="ghost"
            size="sm"
            onClick={() => setShowAddSheet(true)}
            aria-label={`Add task to ${title}`}
            className="w-full text-muted-foreground hover:text-foreground border border-dashed border-border"
          >
            <Plus className="w-3 h-3 mr-1" />
            Add task
          </Button>

          {tasks.length === 0 && (
            <p className="text-xs text-muted-foreground text-center py-4">
              {emptyMessage}
            </p>
          )}

          {hiddenCount > 0 && onShowAll && (
            <Button
              variant="link"
              size="sm"
              onClick={onShowAll}
              className="w-full text-xs text-muted-foreground"
            >
              Show {hiddenCount} hidden {hiddenCount === 1 ? "task" : "tasks"}
            </Button>
          )}
        </CardContent>
      </Card>

      <PlannedTaskDialog
        isOpen={showAddSheet}
        onClose={() => setShowAddSheet(false)}
        defaultStatus={status}
      />
    </>
  );
};
