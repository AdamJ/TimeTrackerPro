import React from "react";
import type { DayRecord } from "@/contexts/TimeTrackingContext";
import type { TaskCategory } from "@/config/categories";
import { getStripBlocks, type HourWindow } from "@/utils/archiveUtils";

interface DayStripProps {
  day: DayRecord;
  hours: HourWindow;
  categoryMap: Map<string, TaskCategory>;
}

/** When the day's work happened, a block per task. Decorative: the times are in words beside it. */
export const DayStrip: React.FC<DayStripProps> = ({ day, hours, categoryMap }) => (
  <div data-slot="day-strip" aria-hidden="true">
    {getStripBlocks(day, hours).map((block) => (
      <span
        key={block.id}
        style={
          {
            left: `${block.left}%`,
            width: `${block.width}%`,
            "--blaze": categoryMap.get(block.category ?? "")?.color,
          } as React.CSSProperties
        }
      />
    ))}
  </div>
);
