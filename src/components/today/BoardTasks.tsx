import React, { useMemo } from "react";
import { Play } from "lucide-react";
import { Link } from "react-router-dom";
import { StatusSign } from "@/components/StatusSign";
import { Button } from "@/components/ui/button";
import { useTimeTracking } from "@/hooks/useTimeTracking";
import { resolveTaskInitiative } from "@/utils/progressUtils";
import { formatDuration } from "@/utils/timeUtil";
import { RULE_WIDTH, wavyRulePath } from "@/utils/trailMap";

const MAX_VISIBLE = 4;

/**
 * Board tasks that can be started right away, those in progress first. Before
 * the day starts, starting one starts the day too. Goes inside a `today-card`.
 */
export const BoardTasks: React.FC = () => {
  const { plannedTasks, categories, initiatives, isDayStarted, startDayAndPullPlannedTask } = useTimeTracking();

  const open = useMemo(
    () =>
      plannedTasks
        .filter((task) => task.status === "in_progress" || task.status === "todo")
        .sort(
          (a, b) =>
            Number(b.status === "in_progress") - Number(a.status === "in_progress") ||
            a.priority - b.priority ||
            a.createdAt.localeCompare(b.createdAt),
        ),
    [plannedTasks],
  );

  return (
    <section data-slot="board-tasks" aria-labelledby="board-tasks-heading">
      <header>
        <h2 id="board-tasks-heading">
          {isDayStarted ? "Start" : "Or start"} with a task <span data-part="wide">from your board</span>
        </h2>
        <Link to="/tasks">
          All {open.length > MAX_VISIBLE && <span data-part="wide">{open.length} open</span>} tasks
        </Link>
      </header>
      {open.length === 0 ? (
        <p data-slot="board-tasks-empty">{isDayStarted
            ? "No open tasks on your board. Press Add task to start something new."
            : "No open tasks on your board. You can add a task once the day starts."}</p>
      ) : (
        <ul>
          {open.slice(0, MAX_VISIBLE).map((task, i) => {
            const category = categories.find((c) => c.id === task.category);
            const initiative = resolveTaskInitiative(task, initiatives);
            const action = task.status === "in_progress" ? "Resume" : "Start";
            return (
              <li key={task.id}>
                <div data-slot="start-task">
                  <StatusSign status={task.status} />
                  <h3 data-slot="task-title">
                    {task.title}
                  </h3>
                  <p data-slot="task-meta">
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
                    {task.project && <span>{task.project}</span>}
                    {initiative && <span data-part="wide">{initiative.name}</span>}
                    {task.timeSpent > 0 && <span>{formatDuration(task.timeSpent)} so far</span>}
                  </p>
                  <Button
                    variant="outline"
                    className="h-11 border px-3.5"
                    aria-label={`${action} ${task.title}`}
                    onClick={() => startDayAndPullPlannedTask(task.id)}
                  >
                    <Play aria-hidden="true" />
                    {action}
                  </Button>
                </div>
                <svg
                  data-slot="log-entry-rule"
                  aria-hidden="true"
                  viewBox={`0 0 ${RULE_WIDTH} 10`}
                  preserveAspectRatio="none"
                >
                  <path d={wavyRulePath(i + 2)} />
                </svg>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
};
