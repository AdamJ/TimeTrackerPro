import { describe, it, expect } from "vitest";
import {
  DESKTOP_MAP,
  PHONE_MAP,
  contourBands,
  placeTrailStops,
  pointOnRoute,
  wavyRulePath,
} from "@/utils/trailMap";

const at = (hhmm: string) => new Date(`2026-12-24T${hhmm}:00`);
const distance = (a: { x: number; y: number }, b: { x: number; y: number }) =>
  Math.hypot(a.x - b.x, a.y - b.y);

describe("placeTrailStops", () => {
  it("places one stop per task, spaced by start time", () => {
    const stops = placeTrailStops([at("08:00"), at("10:00"), at("11:00")], at("12:00"), DESKTOP_MAP.route);
    expect(stops).toEqual([
      pointOnRoute(DESKTOP_MAP.route, 0),
      pointOnRoute(DESKTOP_MAP.route, 0.5),
      pointOnRoute(DESKTOP_MAP.route, 0.75),
    ]);
  });

  it("orders stops by time whatever order the tasks come in", () => {
    const inOrder = placeTrailStops([at("08:00"), at("10:00")], at("12:00"), DESKTOP_MAP.route);
    expect(placeTrailStops([at("10:00"), at("08:00")], at("12:00"), DESKTOP_MAP.route)).toEqual(inOrder);
  });

  it.each([
    ["desktop", DESKTOP_MAP.route],
    ["phone", PHONE_MAP.route],
  ])("drops stops that would overlap on a busy day (%s)", (_name, route) => {
    const starts = Array.from({ length: 40 }, (_, i) => new Date(at("08:00").getTime() + i * 12 * 60000));
    const now = at("16:00");
    const stops = placeTrailStops(starts, now, route);

    expect(stops.length).toBeGreaterThan(2);
    expect(stops.length).toBeLessThan(starts.length);
    expect(stops[0]).toEqual(pointOnRoute(route, 0));
    stops.slice(1).forEach((stop, i) => expect(distance(stop, stops[i])).toBeGreaterThanOrEqual(20));
    stops.forEach((stop) => expect(distance(stop, pointOnRoute(route, 1))).toBeGreaterThanOrEqual(24));
  });

  it("keeps the first stop at the trailhead when a task has only just started", () => {
    expect(placeTrailStops([at("08:00")], at("08:00"), DESKTOP_MAP.route)).toEqual([
      pointOnRoute(DESKTOP_MAP.route, 0),
    ]);
  });

  it("never places a stop past the marker when a start time is in the future", () => {
    const stops = placeTrailStops([at("08:00"), at("13:00")], at("12:00"), DESKTOP_MAP.route);
    expect(stops).toEqual([pointOnRoute(DESKTOP_MAP.route, 0)]);
  });

  it("returns nothing without tasks", () => {
    expect(placeTrailStops([], at("12:00"), DESKTOP_MAP.route)).toEqual([]);
  });
});

describe("map drawing", () => {
  it("ends the route on the peak", () => {
    for (const map of [DESKTOP_MAP, PHONE_MAP]) {
      expect(distance(pointOnRoute(map.route, 1), map.peak)).toBeLessThan(16);
    }
  });

  it("draws closed bands from the outside in, lightest at the peak", () => {
    const bands = contourBands(DESKTOP_MAP);
    expect(bands).toHaveLength(DESKTOP_MAP.bands);
    bands.forEach((band) => expect(band.d).toMatch(/^M.*Z$/));
    expect(bands[0].peakMix).toBe(0);
    expect(bands.at(-1)!.peakMix).toBeGreaterThan(80);
  });

  it("draws the same rule for the same seed", () => {
    expect(wavyRulePath(3)).toBe(wavyRulePath(3));
    expect(wavyRulePath(3)).not.toBe(wavyRulePath(4));
  });
});
