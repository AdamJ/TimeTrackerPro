import React from "react";
import type { Task } from "@/contexts/TimeTrackingContext";
import type { TaskCategory } from "@/config/categories";
import { FocusControl } from "@/components/today/FocusControl";
import { TaskActions } from "@/components/today/TaskActions";
import { TaskMeta } from "@/components/today/TaskMeta";
import { TrailMap } from "@/components/today/TrailMap";
import { formatDuration, splitClockTime } from "@/utils/timeUtil";

interface RunningTaskCoverProps {
  task: Task;
  category?: TaskCategory;
  /** Time on this task so far, in milliseconds. */
  duration: number;
  /** When each of the day's tasks started, this one included. */
  starts: Date[];
  now: Date;
  onDelete: (taskId: string) => void;
}

/** The running task, on a contour map of the day so far. */
export const RunningTaskCover: React.FC<RunningTaskCoverProps> = ({
  task,
  category,
  duration,
  starts,
  now,
  onDelete,
}) => {
  const { time, period } = splitClockTime(task.startTime);

  return (
    <section data-slot="today-cover" data-state="running" aria-label="Current task">
      <TaskActions task={task} onDelete={onDelete}>
        {(actions) => (
          <div data-slot="today-cover-body">
            <TrailMap starts={starts} now={now} />
            <div data-slot="today-cover-text">
              <h3 data-slot="task-title">{task.title}</h3>
              <TaskMeta task={task} category={category} />
            </div>
            <div data-slot="today-cover-foot">
              <div data-slot="today-cover-time">
                <p data-slot="today-cover-duration">{formatDuration(duration)}</p>
                <p data-slot="today-cover-since">
                  Since {time} {period}
                </p>
              </div>
              <FocusControl />
            </div>
            {actions}
          </div>
        )}
      </TaskActions>
    </section>
  );
};
