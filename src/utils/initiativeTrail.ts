import type { Point } from "@/utils/trailMap";

/**
 * Geometry for an initiative's trail: how far along its linked tasks are, drawn
 * as a path to a flag. Pure: the look lives in `src/styles/initiatives.css`.
 */

export const TRAIL_WIDTH = 276;
export const TRAIL_HEIGHT = 54;

/** Past this many tasks, stops would crowd together, so the trail shows one marker instead. */
export const MAX_TRAIL_STOPS = 12;

const START: Point = { x: 9, y: TRAIL_HEIGHT - 10 };
const END: Point = { x: TRAIL_WIDTH - 15, y: 18 };
const SEGMENTS = 40;
/** Where the blocked sign sits on a long trail, and the room it needs around it. */
const BLOCKED_AT = 0.9;
const MIN_SIGN_GAP = 18;

export type TrailStopKind = "done" | "open" | "blocked";

export interface TrailStop extends Point {
  kind: TrailStopKind;
}

export interface InitiativeTrail {
  /** The part already walked, or null when nothing is done. */
  walked: string | null;
  /** The part still ahead, or null when everything is done. */
  ahead: string | null;
  stops: TrailStop[];
  /** Where you are, on long trails only. */
  marker: Point | null;
  flag: Point;
}

const pointAt = (share: number): Point => ({
  x: START.x + (END.x - START.x) * share,
  y: START.y + (END.y - START.y) * share - 7 * Math.sin(2 * Math.PI * share),
});

const pathBetween = (from: number, to: number): string =>
  "M" +
  Array.from({ length: SEGMENTS + 1 }, (_, k) => {
    const { x, y } = pointAt(from + ((to - from) * k) / SEGMENTS);
    return `${x.toFixed(1)} ${y.toFixed(1)}`;
  }).join("L");

/** Done tasks come first, then open ones, with blocked ones nearest the flag. */
export const getInitiativeTrail = (done: number, blocked: number, total: number): InitiativeTrail | null => {
  if (total <= 0) return null;

  const complete = done >= total;
  const long = total > MAX_TRAIL_STOPS;
  const stops: TrailStop[] = [];
  let walkedTo: number;

  if (long) {
    walkedTo = done / total;
    stops.push({ ...pointAt(0), kind: done > 0 ? "done" : "open" });
    // Past the marker, or left out when there is no room. The count beside the trail still says it.
    const signAt = Math.max(BLOCKED_AT, (walkedTo + 1) / 2);
    if (blocked > 0 && (signAt - walkedTo) * (END.x - START.x) >= MIN_SIGN_GAP) {
      stops.push({ ...pointAt(signAt), kind: "blocked" });
    }
  } else {
    walkedTo = complete ? 1 : Math.max(0, done - 1) / total;
    for (let i = 0; i < total; i++) {
      const kind = i < done ? "done" : i >= total - blocked ? "blocked" : "open";
      stops.push({ ...pointAt(i / total), kind });
    }
  }

  return {
    walked: walkedTo > 0 ? pathBetween(0, walkedTo) : null,
    ahead: complete ? null : pathBetween(walkedTo, 1),
    stops,
    marker: long && !complete ? pointAt(walkedTo) : null,
    flag: pointAt(1),
  };
};
