import React from "react";
import {
  DESKTOP_MAP,
  PHONE_MAP,
  contourBands,
  placeTrailStops,
  pointOnRoute,
  routePath,
  type TrailMapShape,
} from "@/utils/trailMap";

/** The hills never change, so they are drawn once and skipped on each clock tick. */
const Terrain = React.memo(({ map }: { map: TrailMapShape }) => (
  <>
    {contourBands(map).map((band) => (
      <path
        key={band.d}
        data-slot="trail-band"
        data-index={band.index || undefined}
        d={band.d}
        style={{ "--peak-mix": `${band.peakMix}%`, "--line-mix": `${band.lineMix}%` } as React.CSSProperties}
      />
    ))}
    <path data-slot="trail-route" d={routePath(map.route)} />
  </>
));
Terrain.displayName = "Terrain";

interface TrailMapProps {
  /** When each of the day's tasks started, the running one included. */
  starts: Date[];
  now: Date;
}

const MapDrawing = ({ map, size, starts, now }: TrailMapProps & { map: TrailMapShape; size: "wide" | "narrow" }) => {
  const stops = placeTrailStops(starts, now, map.route);
  const marker = pointOnRoute(map.route, 1);
  return (
    <svg
      data-slot="trail-map"
      data-size={size}
      aria-hidden="true"
      width={map.width}
      height={map.height}
      viewBox={`0 0 ${map.width} ${map.height}`}
    >
      <Terrain map={map} />
      {stops.map((stop, i) => (
        <circle key={i} data-slot="trail-stop" cx={stop.x} cy={stop.y} r={6} />
      ))}
      <circle data-slot="trail-marker" cx={marker.x} cy={marker.y} r={13} />
      <circle data-slot="trail-marker-dot" cx={marker.x} cy={marker.y} r={6} />
    </svg>
  );
};

/**
 * The day drawn as a trail: a stop for each task and a marker for now.
 * Decorative, so it is hidden from screen readers. Both sizes are rendered and
 * `today.css` shows the one that fits the card, not the window.
 */
export const TrailMap: React.FC<TrailMapProps> = (props) => (
  <>
    <MapDrawing map={DESKTOP_MAP} size="wide" {...props} />
    <MapDrawing map={PHONE_MAP} size="narrow" {...props} />
  </>
);
