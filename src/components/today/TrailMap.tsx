import React from "react";
import {
  DESKTOP_MAP,
  FORM_MAP,
  FORM_PHONE_MAP,
  NAV_BAR_MAP,
  NAV_MAP,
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

interface MapDrawingProps extends TrailMapProps {
  map: TrailMapShape;
  size: "wide" | "narrow";
  /** End the trail on a plus sign (the task about to start) instead of the running task's marker. */
  next?: boolean;
}

const MapDrawing = ({ map, size, starts, now, next }: MapDrawingProps) => {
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
      <circle data-slot="trail-marker" cx={marker.x} cy={marker.y} r={next ? 15 : 13} />
      {next ? (
        <path data-slot="trail-marker-plus" d={`M${marker.x} ${marker.y - 6}v12M${marker.x - 6} ${marker.y}h12`} />
      ) : (
        <circle data-slot="trail-marker-dot" cx={marker.x} cy={marker.y} r={6} />
      )}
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

/** The same trail for the top of a form dialog, ending on the task about to start. Shown by width in `form-dialog.css`. */
export const NextStopMap: React.FC<TrailMapProps> = (props) => (
  <>
    <MapDrawing map={FORM_MAP} size="wide" next {...props} />
    <MapDrawing map={FORM_PHONE_MAP} size="narrow" next {...props} />
  </>
);

/** A small crop of the same trail for the running task in the navigation. */
export const NavMap: React.FC<TrailMapProps & { placement: "sidebar" | "bar" }> = ({ placement, ...props }) => (
  <MapDrawing map={placement === "sidebar" ? NAV_MAP : NAV_BAR_MAP} size="wide" {...props} />
);
