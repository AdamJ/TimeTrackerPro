import { describe, expect, it } from "vitest";
import { getRidge } from "@/utils/weekRidge";

describe("getRidge", () => {
  it("spaces the summits evenly, higher for more hours", () => {
    const { summits } = getRidge([0.5, 1, 0]);
    expect(summits.map(({ x }) => x)).toEqual([16.67, 50, 83.33]);
    expect(summits.map(({ y }) => y)).toEqual([56, 12, 100]);
  });

  it("keeps heights inside the box", () => {
    expect(getRidge([-1, 4]).summits.map(({ y }) => y)).toEqual([100, 12]);
  });

  it("starts and ends every layer on the ground", () => {
    const { layers } = getRidge([0.5, 1]);
    expect(layers).toHaveLength(5);
    for (const { line, area } of layers) {
      expect(line).toMatch(/^M0 100C.* 100 100$/);
      expect(area).toBe(`${line}Z`);
    }
  });
});
