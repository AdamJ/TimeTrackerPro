import React from "react";
import { TrailMap } from "@/components/today/TrailMap";
import type { Task } from "@/contexts/TimeTrackingContext";
import { countTasks, formatClock } from "@/utils/archiveUtils";
import { getTotalDayDuration } from "@/utils/calculationUtils";
import { formatDuration } from "@/utils/timeUtil";

interface DayDoneCoverProps {
  tasks: Task[];
  dayStartTime: Date;
}

/** An ended day's total, on a trail that has reached the flag. */
export const DayDoneCover: React.FC<DayDoneCoverProps> = ({ tasks, dayStartTime }) => {
  // The day ends with its last task, as it does once it is posted.
  const end = new Date(Math.max(dayStartTime.getTime(), ...tasks.map((task) => task.endTime?.getTime() ?? 0)));

  return (
    <section data-slot="today-cover" data-state="done" aria-label="Your day">
      <div data-slot="today-cover-body">
        <TrailMap starts={tasks.map((task) => task.startTime)} now={end} end="done" />
        <div data-slot="today-cover-text">
          <p data-slot="today-cover-duration">{formatDuration(getTotalDayDuration(tasks, null, end))}</p>
          <p data-slot="today-cover-since">
            {formatClock(dayStartTime)} to {formatClock(end)}, {countTasks(tasks.length)}
          </p>
        </div>
      </div>
    </section>
  );
};
