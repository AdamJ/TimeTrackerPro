import React, { useMemo } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { WeekMenu } from "@/components/report/WeekMenu";
import { WeekRidge } from "@/components/report/WeekRidge";
import type { WeekGroup } from "@/utils/reportUtils";
import { formatWeekName, getNeighborWeeks, getProjectWork, getRidgeStops, getWorkDuration } from "@/utils/reportWeeks";
import { formatDuration } from "@/utils/timeUtil";

interface WeekCoverProps {
  weeks: WeekGroup[];
  week: WeekGroup;
  onSelectWeek: (week: WeekGroup) => void;
  onSelectDates: (from: string, to: string) => void;
}

/** The top of the sheet: which week, its hours, and the ridge they make. */
export const WeekCover: React.FC<WeekCoverProps> = ({ weeks, week, onSelectWeek, onSelectDates }) => {
  const { previous, next } = getNeighborWeeks(weeks, week);
  const ridge = useMemo(() => getRidgeStops(week), [week]);
  const projectCount = getProjectWork(week).filter(({ project }) => project !== "No project").length;

  // Kept focusable at either end, so pressing it doesn't drop the focus.
  const step = (target: WeekGroup | undefined, name: string, Icon: typeof ChevronLeft) => (
    <button
      type="button"
      data-slot="report-week-step"
      aria-label={target ? `${name} week, ${formatWeekName(target)}` : `No ${name.toLowerCase()} week`}
      aria-disabled={!target || undefined}
      onClick={() => target && onSelectWeek(target)}
    >
      <Icon aria-hidden="true" />
    </button>
  );

  return (
    <div data-slot="report-cover">
      <div data-slot="report-week">
        {step(previous, "Previous", ChevronLeft)}
        <WeekMenu weeks={weeks} week={week} onSelectWeek={onSelectWeek} onSelectDates={onSelectDates} />
        {step(next, "Next", ChevronRight)}
        <p>
          <strong>{formatDuration(getWorkDuration(week))}</strong>
          {projectCount > 0 && ` on ${projectCount} ${projectCount === 1 ? "project" : "projects"}`}
        </p>
      </div>
      <WeekRidge {...ridge} />
    </div>
  );
};
