import React, { useMemo } from "react";
import { formatDuration, formatDurationLong } from "@/utils/timeUtil";
import type { RidgeStop } from "@/utils/reportWeeks";
import { getRidge } from "@/utils/weekRidge";

/** The week's hours as a ridge. The drawing is decorative; the list under it says the same. */
export const WeekRidge: React.FC<{ stops: RidgeStop[]; full: number }> = React.memo(({ stops, full }) => {
  const { layers, summits } = useMemo(() => getRidge(stops.map((stop) => stop.duration / full)), [stops, full]);

  return (
    <div data-slot="week-ridge" style={{ "--ridge-stops": stops.length } as React.CSSProperties}>
      <div aria-hidden="true" data-slot="week-ridge-art">
        <svg viewBox="0 0 100 100" preserveAspectRatio="none">
          {layers.map(({ line, area }, i) => (
            <g key={i} data-layer={i}>
              <path data-part="area" d={area} />
              <path data-part="line" d={line} vectorEffect="non-scaling-stroke" />
            </g>
          ))}
        </svg>
        {summits.map(({ x, y }, i) => (
          <span key={stops[i].key} data-empty={stops[i].duration === 0 || undefined} style={{ left: `${x}%`, top: `${y}%` }} />
        ))}
      </div>
      <ul aria-label="Hours by date">
        {stops.map(({ key, label, duration }) => (
          <li key={key}>
            <span>{label}</span>
            <span aria-hidden="true">{formatDuration(duration)}</span>
            <span className="sr-only">: {formatDurationLong(duration)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
});
WeekRidge.displayName = "WeekRidge";
