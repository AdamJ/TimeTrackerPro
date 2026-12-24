import React from "react";
import { Play, Target } from "lucide-react";
import type { PlannedTask } from "@/contexts/TimeTrackingContext";
import type { CardBadge } from "@/hooks/useTaskBoardView";
import { useTimeTracking } from "@/hooks/useTimeTracking";
import { MarkdownDisplay } from "@/components/MarkdownDisplay";
import { PlannedTaskActions } from "@/components/PlannedTaskActions";
import { Button } from "@/components/ui/button";
import { resolveTaskInitiative } from "@/utils/progressUtils";
import { formatDuration } from "@/utils/timeUtil";

interface PlannedTaskCardProps {
  task: PlannedTask;
  isDayStarted: boolean;
  isDayStale: boolean;
  /** Details to leave off the card. */
  hiddenBadges?: CardBadge[];
}

// Shared so the default keeps one identity and React.memo still works.
const NO_HIDDEN_BADGES: CardBadge[] = [];

/** One task in a board column. Styled in `src/styles/tasks.css`. */
const PlannedTaskCardComponent: React.FC<PlannedTaskCardProps> = ({
  task,
  isDayStarted,
  isDayStale,
  hiddenBadges = NO_HIDDEN_BADGES,
}) => {
  const { categories, initiatives } = useTimeTracking();
  const isShown = (badge: CardBadge) => !hiddenBadges.includes(badge);
  const category = isShown("category") ? categories.find((c) => c.id === task.category) : undefined;
  const project = isShown("project") ? task.project : undefined;
  const client = isShown("client") ? task.client : undefined;
  const initiative = isShown("initiative") ? resolveTaskInitiative(task, initiatives) : undefined;
  const showTime = task.timeSpent > 0 && isShown("time");

  return (
    <PlannedTaskActions task={task} isDayStarted={isDayStarted} isDayStale={isDayStale}>
      {({ menu, quickAction, isRunning, openEdit }) => (
        <li data-slot="task-item" data-running={isRunning || undefined}>
          <div data-slot="task-item-head">
            <h3 data-slot="task-title">
              <Button
                type="button"
                variant="link"
                className="h-auto justify-start whitespace-normal p-0 text-left text-[length:inherit] text-foreground"
                onClick={openEdit}
              >
                {task.title}
              </Button>
            </h3>
            <div data-slot="task-actions">{menu}</div>
          </div>

          {task.description && (
            <div data-slot="task-description" className="line-clamp-2">
              <MarkdownDisplay content={task.description} />
            </div>
          )}

          {(category || project || client || initiative) && (
            <div data-slot="task-meta">
              {category && (
                <span data-slot="task-category">
                  <span
                    data-slot="blaze"
                    aria-hidden="true"
                    style={{ "--blaze": category.color } as React.CSSProperties}
                  />
                  {category.name}
                </span>
              )}
              {project && <span>{project}</span>}
              {client && <span>{client}</span>}
              {initiative && (
                <span data-slot="task-initiative">
                  <Target aria-hidden="true" />
                  <span className="sr-only">Initiative: </span>
                  <span>{initiative.name}</span>
                </span>
              )}
            </div>
          )}

          {(isRunning || quickAction || showTime) && (
            <div data-slot="task-item-foot">
              {isRunning && <p data-slot="task-running">Timing now</p>}
              {quickAction && (
                <Button
                  type="button"
                  variant="outline"
                  className="h-11 border"
                  aria-label={`${quickAction.label} ${task.title}`}
                  onClick={quickAction.run}
                >
                  <Play aria-hidden="true" />
                  {quickAction.label}
                </Button>
              )}
              {showTime && (
                <p data-slot="task-time">
                  {formatDuration(task.timeSpent)}
                  <span className="sr-only"> tracked</span>
                </p>
              )}
            </div>
          )}
        </li>
      )}
    </PlannedTaskActions>
  );
};

export const PlannedTaskCard = React.memo(PlannedTaskCardComponent);
