import { describe, expect, it } from "vitest";
import { ENTITY_COLORS, findEntityColor, getUnusedColor } from "@/utils/entityColors";
import { DEFAULT_CATEGORIES } from "@/config/categories";
import { DEFAULT_PROJECTS } from "@/config/projects";
import { formatRate, parseRate } from "@/utils/hourlyRate";

const luminance = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

describe("entity colors", () => {
  it("are all at least 3:1 on the sand background and on hover", () => {
    for (const ground of ["#f5f0e8", "#e8dbc7"]) {
      for (const { name, value } of ENTITY_COLORS) {
        expect((luminance(ground) + 0.05) / (luminance(value) + 0.05), `${name} on ${ground}`).toBeGreaterThanOrEqual(3);
      }
    }
  });

  it("are found whatever the case, and other colors aren't", () => {
    expect(findEntityColor("#A73F22")?.name).toBe("Rust");
    expect(findEntityColor("#3B82F6")).toBeUndefined();
  });

  it("are used once each by the starting categories and projects", () => {
    for (const items of [DEFAULT_CATEGORIES, DEFAULT_PROJECTS]) {
      expect(items.every(({ color }) => findEntityColor(color))).toBe(true);
      expect(new Set(items.map(({ color }) => color)).size).toBe(items.length);
    }
  });

  it("start with one nothing uses yet", () => {
    expect(getUnusedColor([{ color: "#A73F22" }, {}])).toBe("#a86a00");
    expect(getUnusedColor(ENTITY_COLORS.map(({ value }) => ({ color: value })))).toBe("#a73f22");
  });
});

describe("hourly rate", () => {
  it("reads what people type", () => {
    expect(["95", "95.5", "$1,200.00", ".5", " "].map(parseRate)).toEqual([95, 95.5, 1200, 0.5, undefined]);
    expect(["-5", "95/hr", "1.2.3", "."].map(parseRate)).toEqual([null, null, null, null]);
  });

  it("shows cents, and never rounds a rate", () => {
    expect([95, 19.99, 87.125].map(formatRate)).toEqual(["95.00", "19.99", "87.125"]);
  });
});
