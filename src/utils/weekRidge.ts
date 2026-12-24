/**
 * Geometry for the week's ridge: one summit per stop, as high as its hours.
 * Drawn in a 100 by 100 box that stretches to fit. Colors live in
 * `src/styles/report.css`.
 */

/** Room above the highest summit for its marker. */
const TOP = 12;
const BASE = 100;
/** How far down the ridge dips between two summits, as a share of the lower one. */
const DIP = 0.52;
/** The outline first, then the contour lines under it. */
const LAYERS = [1, 0.8, 0.6, 0.4, 0.2];

export interface RidgeShape {
  /** From the outline in. `line` is the edge; `area` closes it along the base. */
  layers: Array<{ line: string; area: string }>;
  summits: Array<{ x: number; y: number }>;
}

const round = (value: number) => Math.round(value * 100) / 100;

/** Heights run from 0 to 1. */
export function getRidge(heights: number[]): RidgeShape {
  const column = 100 / Math.max(1, heights.length);
  const level = (height: number) => BASE - (BASE - TOP) * Math.min(1, Math.max(0, height));

  const layers = LAYERS.map((share) => {
    const points = [{ x: 0, y: BASE }];
    heights.forEach((height, i) => {
      points.push({ x: column * (i + 0.5), y: level(height * share) });
      if (i < heights.length - 1) {
        points.push({ x: column * (i + 1), y: level(Math.min(height, heights[i + 1]) * share * DIP) });
      }
    });
    points.push({ x: 100, y: BASE });

    let line = `M0 ${BASE}`;
    for (let i = 1; i < points.length; i++) {
      const from = points[i - 1];
      const to = points[i];
      const middle = round((from.x + to.x) / 2);
      line += `C${middle} ${round(from.y)} ${middle} ${round(to.y)} ${round(to.x)} ${round(to.y)}`;
    }
    return { line, area: `${line}Z` };
  });

  return { layers, summits: heights.map((height, i) => ({ x: round(column * (i + 0.5)), y: round(level(height)) })) };
}
