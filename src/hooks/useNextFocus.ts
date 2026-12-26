import { useCallback, useEffect, useRef } from "react";

/**
 * For a button that removes itself, or its row, when pressed: call the returned
 * function with the id of what should get focus once the change has rendered.
 */
export function useNextFocus() {
  const nextId = useRef<string | null>(null);
  useEffect(() => {
    if (!nextId.current) return;
    document.getElementById(nextId.current)?.focus();
    nextId.current = null;
  });
  return useCallback((id: string) => {
    nextId.current = id;
  }, []);
}

/** The row to focus once the one at `index` is gone: the next one, else the one before it. */
export const getNeighborId = (rows: { id: string }[], index: number): string | undefined =>
  (rows[index + 1] ?? rows[index - 1])?.id;
