/**
 * Geometry for the Dashboard's contour map. Everything here is pure: colors
 * live in `src/styles/today.css`, and nothing depends on React.
 */

export interface Point {
  x: number;
  y: number;
}

/** A cubic Bézier: start, two control points, end. */
export type Route = readonly [Point, Point, Point, Point];

export interface TrailMapShape {
  width: number;
  height: number;
  peak: Point;
  /** Distance between contour lines, in pixels. */
  step: number;
  bands: number;
  /** Share of the bands, from the outside in, left at the ground color so text on them stays readable. */
  flatShare: number;
  route: Route;
}

const p = (x: number, y: number): Point => ({ x, y });

export const DESKTOP_MAP: TrailMapShape = {
  width: 936,
  height: 184,
  peak: p(700, 88),
  step: 20,
  bands: 11,
  flatShare: 0.35,
  route: [p(916, 158), p(760, 186), p(806, 98), p(700, 80)],
};

export const PHONE_MAP: TrailMapShape = {
  width: 352,
  height: 196,
  peak: p(284, 92),
  step: 13,
  bands: 9,
  flatShare: 0.6,
  route: [p(334, 178), p(262, 190), p(330, 120), p(284, 86)],
};

/** The phone map with a shorter trail, for a day that hasn't started or is done: its trailhead has to show. */
export const DAY_PHONE_MAP: TrailMapShape = {
  ...PHONE_MAP,
  route: [p(328, 150), p(262, 158), p(330, 112), p(284, 86)],
};

/** The same hills, cropped for the top of a form dialog. */
export const FORM_MAP: TrailMapShape = {
  width: 596,
  height: 132,
  peak: p(440, 58),
  step: 19,
  bands: 9,
  flatShare: 0.55,
  route: [p(250, 118), p(330, 130), p(330, 50), p(424, 62)],
};

export const FORM_PHONE_MAP: TrailMapShape = {
  width: 390,
  height: 150,
  peak: p(292, 66),
  step: 16,
  bands: 8,
  flatShare: 0.55,
  route: [p(378, 136), p(320, 150), p(345, 96), p(288, 74)],
};

/** The same hills behind the running task in the sidebar, and above the phone tab bar. */
export const NAV_MAP: TrailMapShape = {
  width: 216,
  height: 120,
  peak: p(168, 74),
  step: 10,
  bands: 9,
  flatShare: 0.6,
  route: [p(206, 14), p(196, 50), p(140, 34), p(168, 76)],
};

export const NAV_BAR_MAP: TrailMapShape = {
  width: 390,
  height: 58,
  peak: p(312, 24),
  step: 14,
  bands: 8,
  flatShare: 0.55,
  route: [p(410, 52), p(370, 60), p(350, 20), p(312, 26)],
};

const CONTOUR_POINTS = 40;

/** One closed contour line around the peak, smoothed through its points. */
const contourPath = (peak: Point, radius: number, index: number): string => {
  const points = Array.from({ length: CONTOUR_POINTS }, (_, k) => {
    const angle = (2 * Math.PI * k) / CONTOUR_POINTS;
    const wobble =
      1 +
      0.17 * Math.sin(2 * angle + 0.5 + index * 0.09) +
      0.1 * Math.sin(3 * angle + 1.7 - index * 0.12) +
      0.04 * Math.sin(5 * angle + index * 0.3);
    return p(
      peak.x + radius * 1.35 * wobble * Math.cos(angle),
      peak.y + radius * 0.86 * wobble * Math.sin(angle),
    );
  });
  const point = (k: number) => points[(k + CONTOUR_POINTS) % CONTOUR_POINTS];
  const xy = (x: number, y: number) => `${Math.round(x)} ${Math.round(y)}`;

  const curves = points.map((from, k) => {
    const before = point(k - 1);
    const to = point(k + 1);
    const after = point(k + 2);
    return (
      `C${xy(from.x + (to.x - before.x) / 6, from.y + (to.y - before.y) / 6)} ` +
      `${xy(to.x - (after.x - from.x) / 6, to.y - (after.y - from.y) / 6)} ${xy(to.x, to.y)}`
    );
  });
  return `M${xy(points[0].x, points[0].y)}${curves.join("")}Z`;
};

export interface ContourBand {
  d: string;
  /** Percent of the peak color mixed into the ground color. */
  peakMix: number;
  /** Percent of the text color mixed into the ground color for the line. */
  lineMix: number;
  /** Every fourth line is heavier, as on a printed map. */
  index: boolean;
}

/** Bands from the outside in, so each one paints over the last. */
export const contourBands = ({ peak, step, bands, flatShare }: TrailMapShape): ContourBand[] =>
  Array.from({ length: bands }, (_, j) => {
    const ring = bands - j;
    const height = (j + 1) / bands;
    const climb = Math.max(0, (height - flatShare) / (1 - flatShare));
    return {
      d: contourPath(peak, step * ring - step * 0.35, ring),
      peakMix: Math.round(climb ** 1.3 * 90),
      lineMix: Math.round(12 + 34 * height),
      index: ring % 4 === 0,
    };
  });

export const routePath = ([start, c1, c2, end]: Route): string =>
  `M${start.x} ${start.y}C${c1.x} ${c1.y} ${c2.x} ${c2.y} ${end.x} ${end.y}`;

export const pointOnRoute = ([start, c1, c2, end]: Route, t: number): Point => {
  const u = 1 - t;
  const along = (axis: keyof Point) =>
    u ** 3 * start[axis] + 3 * u ** 2 * t * c1[axis] + 3 * u * t ** 2 * c2[axis] + t ** 3 * end[axis];
  return p(along("x"), along("y"));
};

const MIN_STOP_GAP = 20;
const MIN_MARKER_GAP = 24;
const gap = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);

/**
 * One stop per task, placed by when it started between the first task and now.
 * Stops that would overlap an earlier stop or the marker at the end are left out.
 */
export const placeTrailStops = (starts: Date[], now: Date, route: Route): Point[] => {
  const times = starts.map((start) => start.getTime()).sort((a, b) => a - b);
  if (times.length === 0) return [];

  const span = now.getTime() - times[0];
  const marker = pointOnRoute(route, 1);
  const stops: Point[] = [];
  for (const time of times) {
    const share = span > 0 ? Math.min(1, (time - times[0]) / span) : 0;
    const stop = pointOnRoute(route, share);
    const last = stops.at(-1);
    if (last && gap(last, stop) < MIN_STOP_GAP) continue;
    if (gap(marker, stop) < MIN_MARKER_GAP) continue;
    stops.push(stop);
  }
  return stops;
};

export const RULE_WIDTH = 832;

/** A slightly uneven, hand-drawn line between log entries. */
export const wavyRulePath = (seed: number): string => {
  const segment = 64;
  let d = "M0 5";
  for (let x = 0, k = 0; x < RULE_WIDTH; x += segment, k++) {
    const dip = (5 + 3.2 * Math.sin(seed + k * 1.7)).toFixed(1);
    const end = (5 + 1.2 * Math.sin(seed * 2 + k)).toFixed(1);
    d += `Q${x + segment / 2} ${dip} ${x + segment} ${end}`;
  }
  return d;
};
