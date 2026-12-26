import React from "react";
import {
  DAY_PHONE_MAP,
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
  /**
   * Where the trail stands: `running` ends on the running task's marker, `next` on a plus sign
   * for the task about to start, `ahead` waits at the trailhead with a flag at the peak, and
   * `done` has reached the flag.
   */
  end?: TrailEnd;
}

type TrailEnd = "running" | "next" | "ahead" | "done";

const MapDrawing = ({ map, size, starts, now, end = "running" }: MapDrawingProps) => {
  const stops = placeTrailStops(starts, now, map.route);
  const peak = pointOnRoute(map.route, 1);
  const marker = end === "ahead" ? pointOnRoute(map.route, 0) : peak;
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
      {(end === "ahead" || end === "done") && (
        <g data-slot="trail-flag" data-reached={end === "done" ? "" : undefined}>
          <path data-part="pole" d={`M${peak.x} ${peak.y + 4}v-34`} />
          <path data-part="flag" d={`M${peak.x} ${peak.y - 31}h23l-6 8 6 8h-23z`} />
        </g>
      )}
      {end !== "done" && (
        <circle data-slot="trail-marker" cx={marker.x} cy={marker.y} r={end === "next" ? 15 : 13} />
      )}
      {end === "next" ? (
        <path data-slot="trail-marker-plus" d={`M${marker.x} ${marker.y - 6}v12M${marker.x - 6} ${marker.y}h12`} />
      ) : (
        end !== "done" && <circle data-slot="trail-marker-dot" cx={marker.x} cy={marker.y} r={6} />
      )}
    </svg>
  );
};

/**
 * The day drawn as a trail: a stop for each task and a marker for now.
 * Decorative, so it is hidden from screen readers. Both sizes are rendered and
 * `today.css` shows the one that fits the card, not the window.
 */
export const TrailMap: React.FC<TrailMapProps & { end?: TrailEnd }> = (props) => (
  <>
    <MapDrawing map={DESKTOP_MAP} size="wide" {...props} />
    <MapDrawing map={props.end ? DAY_PHONE_MAP : PHONE_MAP} size="narrow" {...props} />
  </>
);

/** The same trail for the top of a form dialog, ending on the task about to start. Shown by width in `form-dialog.css`. */
export const NextStopMap: React.FC<TrailMapProps> = (props) => (
  <>
    <MapDrawing map={FORM_MAP} size="wide" end="next" {...props} />
    <MapDrawing map={FORM_PHONE_MAP} size="narrow" end="next" {...props} />
  </>
);

/** A small crop of the same trail for the running task in the navigation. */
export const NavMap: React.FC<TrailMapProps & { placement: "sidebar" | "bar" }> = ({ placement, ...props }) => (
  <MapDrawing map={placement === "sidebar" ? NAV_MAP : NAV_BAR_MAP} size="wide" {...props} />
);
