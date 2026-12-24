import React from "react";
import { Link, useLocation } from "react-router-dom";
import { NavMap } from "@/components/today/TrailMap";
import { useCurrentTime } from "@/hooks/useCurrentTime";
import { useTimeTracking } from "@/hooks/useTimeTracking";
import type { Task } from "@/contexts/TimeTrackingContext";
import { elapsedMs, formatDuration } from "@/utils/timeUtil";

interface RunningTaskLinkProps {
  placement: "sidebar" | "bar";
}

/** Holds the clock, so only this re-renders as time passes, not the whole navigation. */
const RunningTask: React.FC<RunningTaskLinkProps & { task: Task; starts: Date[] }> = ({
  placement,
  task,
  starts,
}) => {
  const now = useCurrentTime();
  const time = formatDuration(elapsedMs(task.startTime, now));
  return (
    <Link
      to="/"
      data-slot="running-task"
      data-placement={placement}
      aria-label={`Running: ${task.title}, ${time}. Go to Dashboard`}
    >
      <NavMap placement={placement} starts={starts} now={now} />
      <span data-slot="running-task-title">{task.title}</span>
      <span data-slot="running-task-time">{time}</span>
    </Link>
  );
};

/** The task being timed, on every page but the Dashboard, which already shows it. */
export const RunningTaskLink: React.FC<RunningTaskLinkProps> = ({ placement }) => {
  const { pathname } = useLocation();
  const { isDayStarted, currentTask, tasks } = useTimeTracking();
  if (!isDayStarted || !currentTask || pathname === "/") return null;
  return <RunningTask placement={placement} task={currentTask} starts={tasks.map((task) => task.startTime)} />;
};
