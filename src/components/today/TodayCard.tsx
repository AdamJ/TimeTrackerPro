import React, { useMemo } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import type { Task } from "@/contexts/TimeTrackingContext";
import { useTimeTracking } from "@/hooks/useTimeTracking";
import { LogEntry } from "@/components/today/LogEntry";
import { RunningTaskCover } from "@/components/today/RunningTaskCover";
import { getCurrentTaskDuration } from "@/utils/calculationUtils";

interface TodayCardProps {
  tasks: Task[];
  currentTask: Task | null;
  now: Date;
  onDelete: (taskId: string) => void;
  /** Shown on top when nothing is running, such as the finished day's total. */
  cover?: React.ReactNode;
}

/**
 * The open day as one card: the running task's map on top, then earlier tasks,
 * newest first. All of its styling is in `src/styles/today.css`.
 */
export const TodayCard: React.FC<TodayCardProps> = ({ tasks, currentTask, now, onDelete, cover }) => {
  const { categories } = useTimeTracking();
  const reduceMotion = useReducedMotion();

  const categoryById = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories]);
  const categoryOf = (task: Task) => (task.category ? categoryById.get(task.category) : undefined);

  const running = currentTask ? tasks.find((task) => task.id === currentTask.id) : undefined;
  const entries = tasks
    .filter((task) => task !== running)
    .sort((a, b) => b.startTime.getTime() - a.startTime.getTime());

  if (tasks.length === 0) return null;

  return (
    <div data-slot="today-card">
      {running ? (
        <RunningTaskCover
          key={running.id}
          task={running}
          category={categoryOf(running)}
          duration={running.duration || getCurrentTaskDuration(running, now)}
          starts={tasks.map((task) => task.startTime)}
          now={now}
          onDelete={onDelete}
        />
      ) : (
        cover
      )}
      <ol data-slot="today-log" aria-label={running ? "Earlier today" : "Today"}>
        <AnimatePresence initial={false}>
          {entries.map((task) => (
            <motion.li
              key={task.id}
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: reduceMotion ? 0 : 0.18, ease: "easeOut" }}
            >
              <LogEntry task={task} category={categoryOf(task)} onDelete={onDelete} />
            </motion.li>
          ))}
        </AnimatePresence>
      </ol>
    </div>
  );
};
