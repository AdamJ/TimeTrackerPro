import { describe, expect, it } from "vitest";
import { getInitiativeTrail, MAX_TRAIL_STOPS, TRAIL_HEIGHT, TRAIL_WIDTH } from "@/utils/initiativeTrail";

const kinds = (done: number, blocked: number, total: number) =>
  getInitiativeTrail(done, blocked, total)?.stops.map((stop) => stop.kind);

describe("getInitiativeTrail", () => {
  it("draws nothing without tasks", () => {
    expect(getInitiativeTrail(0, 0, 0)).toBeNull();
  });

  it("puts one stop per task: done first, blocked nearest the flag", () => {
    expect(kinds(2, 1, 5)).toEqual(["done", "done", "open", "open", "blocked"]);
  });

  it("is all ahead when nothing is done, and all walked when everything is", () => {
    expect(getInitiativeTrail(0, 0, 3)).toMatchObject({ walked: null, ahead: expect.any(String), marker: null });
    expect(getInitiativeTrail(3, 0, 3)).toMatchObject({ walked: expect.any(String), ahead: null, marker: null });
  });

  it("swaps stops for one marker past the limit", () => {
    expect(kinds(1, 0, MAX_TRAIL_STOPS)).toHaveLength(MAX_TRAIL_STOPS);
    const long = getInitiativeTrail(10, 3, MAX_TRAIL_STOPS + 8);
    expect(long?.stops.map((stop) => stop.kind)).toEqual(["done", "blocked"]);
    expect(long?.marker?.x).toBeGreaterThan(long!.stops[0].x);
    expect(long?.marker?.x).toBeLessThan(long!.stops[1].x);
  });

  it("drops the marker once a long trail is finished", () => {
    expect(getInitiativeTrail(20, 0, 20)).toMatchObject({ ahead: null, marker: null });
  });

  it("never overlaps the blocked sign and the marker", () => {
    for (let done = 0; done < 100; done++) {
      const { marker, stops } = getInitiativeTrail(done, 1, 100)!;
      const sign = stops.find((stop) => stop.kind === "blocked");
      if (sign) expect(sign.x - marker!.x).toBeGreaterThanOrEqual(17.9);
    }
    expect(kinds(97, 1, 100)).toEqual(["done"]);
  });

  it("stays inside the drawing", () => {
    for (const { x, y } of getInitiativeTrail(4, 2, 12)!.stops) {
      expect(x).toBeGreaterThanOrEqual(8);
      expect(x).toBeLessThanOrEqual(TRAIL_WIDTH - 8);
      expect(y).toBeGreaterThanOrEqual(8);
      expect(y).toBeLessThanOrEqual(TRAIL_HEIGHT - 8);
    }
  });
});
