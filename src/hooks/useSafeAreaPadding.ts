import { useMemo, useSyncExternalStore } from "react";

const SIDES = ["top", "right", "bottom", "left"] as const;
type Side = (typeof SIDES)[number];
type Insets = Record<Side, number>;
/** What Radix accepts as `collisionPadding`. */
type CollisionPadding = number | Partial<Insets>;

const DEFAULT_GAP = 8;

let insets: Insets = { top: 0, right: 0, bottom: 0, left: 0 };

/** The edges the device covers (a dock, camera, or home indicator), from the variables in `public/pwa.css`. */
const readInsets = (): Insets => {
  const styles = getComputedStyle(document.documentElement);
  const read = (side: Side) => parseFloat(styles.getPropertyValue(`--safe-area-inset-${side}`)) || 0;
  const next = { top: read("top"), right: read("right"), bottom: read("bottom"), left: read("left") };
  // Keep the same object while nothing changed, so menus don't render again.
  if (SIDES.some((side) => next[side] !== insets[side])) insets = next;
  return insets;
};

const listeners = new Set<() => void>();
let observer: ResizeObserver | undefined;
const notify = () => {
  const before = insets;
  if (readInsets() !== before) listeners.forEach((listener) => listener());
};

// One set of listeners however many menus are on the page. The body is padded by
// the insets, so its size also changes when they do without the window resizing.
const subscribe = (listener: () => void) => {
  if (listeners.size === 0) {
    readInsets();
    window.addEventListener("resize", notify);
    if (typeof ResizeObserver !== "undefined") {
      observer = new ResizeObserver(notify);
      observer.observe(document.body);
    }
  }
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
    if (listeners.size > 0) return;
    window.removeEventListener("resize", notify);
    observer?.disconnect();
    observer = undefined;
  };
};

/**
 * `collisionPadding` for menus, popovers, and selects. Radix places them against
 * the whole screen, so without this they open under whatever covers its edges.
 */
export const useSafeAreaPadding = (gap: CollisionPadding = DEFAULT_GAP): Insets => {
  const current = useSyncExternalStore(subscribe, () => insets);
  return useMemo(() => {
    const gapOn = (side: Side) => (typeof gap === "number" ? gap : (gap[side] ?? 0));
    return {
      top: current.top + gapOn("top"),
      right: current.right + gapOn("right"),
      bottom: current.bottom + gapOn("bottom"),
      left: current.left + gapOn("left"),
    };
  }, [current, gap]);
};
