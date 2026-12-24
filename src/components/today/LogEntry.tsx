import React from "react";
import type { Task } from "@/contexts/TimeTrackingContext";
import type { TaskCategory } from "@/config/categories";
import { TaskActions } from "@/components/today/TaskActions";
import { TaskMeta } from "@/components/today/TaskMeta";
import { formatDuration, splitClockTime } from "@/utils/timeUtil";
import { RULE_WIDTH, wavyRulePath } from "@/utils/trailMap";

interface LogEntryProps {
  task: Task;
  category?: TaskCategory;
  onDelete: (taskId: string) => void;
}

/** One finished task: when it started, what it was, and how long it took. */
export const LogEntry: React.FC<LogEntryProps> = ({ task, category, onDelete }) => {
  const { time, period } = splitClockTime(task.startTime);

  return (
    <TaskActions task={task} onDelete={onDelete}>
      {(actions) => (
        <div data-slot="log-entry">
          <p data-slot="log-entry-time">
            {time} <span>{period}</span>
          </p>
          <div data-slot="log-entry-text">
            <h3 data-slot="task-title">{task.title}</h3>
            <TaskMeta task={task} category={category} />
          </div>
          <p data-slot="log-entry-duration">{formatDuration(task.duration ?? 0)}</p>
          {actions}
          <svg
            data-slot="log-entry-rule"
            aria-hidden="true"
            viewBox={`0 0 ${RULE_WIDTH} 10`}
            preserveAspectRatio="none"
          >
            <path d={wavyRulePath(task.startTime.getMinutes())} />
          </svg>
        </div>
      )}
    </TaskActions>
  );
};
