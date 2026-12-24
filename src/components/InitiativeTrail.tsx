import React from "react";
import { getInitiativeTrail, TRAIL_HEIGHT, TRAIL_WIDTH } from "@/utils/initiativeTrail";

interface InitiativeTrailProps {
  done: number;
  blocked: number;
  total: number;
}

/**
 * Task progress as a trail to a flag: a stop per task, or one marker when there
 * are too many to tell apart. Hidden from screen readers, so always put the
 * counts in words next to it. Styled in `src/styles/initiatives.css`.
 */
export const InitiativeTrail: React.FC<InitiativeTrailProps> = ({ done, blocked, total }) => {
  const trail = getInitiativeTrail(done, blocked, total);
  if (!trail) return null;
  const { walked, ahead, stops, marker, flag } = trail;

  return (
    <svg
      data-slot="initiative-trail"
      data-complete={ahead ? undefined : ""}
      viewBox={`0 0 ${TRAIL_WIDTH} ${TRAIL_HEIGHT}`}
      preserveAspectRatio="xMinYMid"
      aria-hidden="true"
    >
      {ahead && <path data-part="ahead" d={ahead} />}
      {walked && <path data-part="walked" d={walked} />}
      {stops.map(({ x, y, kind }, i) => (
        <g key={i} data-part="stop" data-kind={kind} transform={`translate(${x.toFixed(1)} ${y.toFixed(1)})`}>
          <circle r={kind === "blocked" ? 7.5 : kind === "done" ? 6.5 : 5.5} />
          {kind === "blocked" && <path d="M-3.5 0h7" />}
        </g>
      ))}
      {marker && (
        <g data-part="marker" transform={`translate(${marker.x.toFixed(1)} ${marker.y.toFixed(1)})`}>
          <circle r="9.5" />
          <circle data-part="marker-dot" r="4.5" />
        </g>
      )}
      <g data-part="flag" transform={`translate(${flag.x.toFixed(1)} ${flag.y.toFixed(1)})`}>
        <path data-part="pole" d="M0 2v-17" />
        <path data-part="cloth" d="M1 -15l12 4.5-12 4.5z" />
      </g>
    </svg>
  );
};
