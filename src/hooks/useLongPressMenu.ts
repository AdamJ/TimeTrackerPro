import { useRef } from "react";
import type { PointerEvent } from "react";
import { useLongPress } from "@/hooks/useLongPress";

/**
 * Handlers that open an element's context menu on a long press, at the point
 * that was pressed. A press on a button or link inside the element, or in a
 * menu portaled out of it, is left alone.
 */
export function useLongPressMenu<T extends HTMLElement>() {
  const pressRef = useRef<{ target: T; clientX: number; clientY: number } | null>(null);

  const { onPointerDown: startLongPress, ...handlers } = useLongPress(() => {
    if (!pressRef.current) return;
    const { target, clientX, clientY } = pressRef.current;
    target.dispatchEvent(
      new MouseEvent("contextmenu", { bubbles: true, cancelable: true, clientX, clientY }),
    );
  });

  const onPointerDown = (event: PointerEvent<T>) => {
    const pressed = event.target as Element;
    if (!event.currentTarget.contains(pressed) || pressed.closest("button, a")) return;
    pressRef.current = { target: event.currentTarget, clientX: event.clientX, clientY: event.clientY };
    startLongPress();
  };

  return { ...handlers, onPointerDown };
}
