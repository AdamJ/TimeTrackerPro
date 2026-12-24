/**
 * Colors offered for projects and categories. Each is at least 3.9:1 on the page's
 * sand background, so a mark is easy to see and tell apart. Colors saved before
 * these existed are kept, and show as Custom.
 */
export const ENTITY_COLORS = [
  { name: "Rust", value: "#a73f22" },
  { name: "Amber", value: "#a86a00" },
  { name: "Olive", value: "#6f7f1c" },
  { name: "Moss", value: "#505f46" },
  { name: "Teal", value: "#0b7d8a" },
  { name: "Lake", value: "#02659c" },
  { name: "Violet", value: "#5a4fa3" },
  { name: "Plum", value: "#7a4b9a" },
  { name: "Berry", value: "#a3315f" },
  { name: "Slate", value: "#5b6670" },
] as const;

const isSameColor = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();

/** The offered color this is, or undefined for a custom one. */
export const findEntityColor = (color: string) => ENTITY_COLORS.find(({ value }) => isSameColor(value, color));

/** What a new project or category starts with: the first offered color nothing uses yet. */
export function getUnusedColor(items: { color?: string }[]): string {
  const unused = ENTITY_COLORS.find(({ value }) => !items.some((item) => isSameColor(value, item.color ?? "")));
  return (unused ?? ENTITY_COLORS[0]).value;
}
