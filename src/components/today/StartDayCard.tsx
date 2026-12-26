import React from "react";
import { ChevronRight, Play } from "lucide-react";
import { Link } from "react-router-dom";
import { BoardTasks } from "@/components/today/BoardTasks";
import { TrailMap } from "@/components/today/TrailMap";
import { Button } from "@/components/ui/button";
import type { DayRecord } from "@/contexts/TimeTrackingContext";
import { countTasks, formatDayShort } from "@/utils/archiveUtils";
import { formatDuration, roundToNearest15Minutes, splitClockTime } from "@/utils/timeUtil";

interface StartDayCardProps {
  now: Date;
  /** The latest archived day, if there is one. */
  lastDay?: DayRecord;
  /** Starts the day at the time shown. */
  onStart: (time: Date) => void;
  onChangeTime: () => void;
}

/** The Dashboard before a day starts: one press starts it, at the time shown. Styled in `src/styles/today.css`. */
export const StartDayCard: React.FC<StartDayCardProps> = ({ now, lastDay, onStart, onChangeTime }) => {
  const startsAt = roundToNearest15Minutes(now);
  const { time, period } = splitClockTime(startsAt);

  return (
    <div data-slot="today-card">
      <section data-slot="today-cover" data-state="ahead" aria-label="Start your day">
        <div data-slot="today-cover-body">
          <TrailMap starts={[]} now={now} end="ahead" />
          <div data-slot="today-cover-text">
            <p data-slot="today-cover-since">Start at</p>
            <p data-slot="today-cover-duration">
              {time} <span>{period}</span>
            </p>
          </div>
          <div data-slot="today-cover-actions">
            <Button variant="outline" size="lg" className="border-0 px-5" onClick={() => onStart(startsAt)}>
              <Play aria-hidden="true" className="text-primary" />
              Start day
            </Button>
            <Button variant="link" className="h-11 px-2 text-current underline" onClick={onChangeTime}>
              Change time
            </Button>
          </div>
        </div>
      </section>
      <BoardTasks />
      {lastDay && (
        <Link to="/archive" data-slot="last-day">
          <span>
            Last day: <strong>{formatDayShort(lastDay.startTime)}, {formatDuration(lastDay.totalDuration)}</strong>,{" "}
            {countTasks(lastDay.tasks.length)}
          </span>
          <ChevronRight aria-hidden="true" />
        </Link>
      )}
    </div>
  );
};
