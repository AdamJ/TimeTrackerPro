import * as React from "react"

import { useIsMobile } from "@/hooks/use-mobile"
import { useVisualViewport } from "@/hooks/useVisualViewport"

// True while the enclosing dialog panel is rendered full screen (small screens),
// so a footer can pin itself to the bottom edge above the keyboard.
export const FullScreenContext = React.createContext(false)

// Below md a dialog fills the screen (a centered modal leaves no room for the
// on-screen keyboard); from md up it is the usual centered modal. The panel is a
// flex column so a footer can sit at the bottom with mt-auto, and a grid again
// from md up. transition-none: duration-200 is for the open/close animation, and
// without it also animates every height change, so the panel lags the keyboard.
export const FULL_SCREEN_PANEL_CLASSES =
  "fixed inset-0 z-50 flex h-dvh w-full flex-col gap-2 overflow-y-auto overscroll-contain bg-background px-4 pb-4 pt-[max(1rem,env(safe-area-inset-top))] pl-[max(1rem,env(safe-area-inset-left))] pr-[max(1rem,env(safe-area-inset-right))] shadow-lg transition-none duration-200 data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=open]:slide-in-from-bottom-8 data-[state=closed]:slide-out-to-bottom-8 md:inset-auto md:left-[50%] md:top-[50%] md:grid md:h-auto md:max-w-lg md:translate-x-[-50%] md:translate-y-[-50%] md:overflow-visible md:rounded-lg md:border md:p-4 md:data-[state=open]:zoom-in-95 md:data-[state=closed]:zoom-out-95 md:data-[state=closed]:slide-out-to-left-1/2 md:data-[state=closed]:slide-out-to-top-[48%] md:data-[state=open]:slide-in-from-left-1/2 md:data-[state=open]:slide-in-from-top-[48%]"

// Footer pinned to the bottom of a full-screen panel. Sticky offsets are measured
// from the panel's content box, so -bottom-4 cancels its pb-4 and keeps the
// footer flush with the bottom edge (no scrolled content showing under it).
// mt-auto drops it to the bottom of the screen when the content is short.
// Buttons share one row, since stacked buttons take half of a short screen once
// the keyboard is open; ones that do not fit wrap above, main action on top.
export const PINNED_FOOTER_CLASSES =
  "sticky -bottom-4 z-10 -mx-4 -mb-4 mt-auto flex-row flex-wrap-reverse max-sm:*:flex-auto gap-2 border-t bg-background px-4 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] sm:space-x-0"

const FIELD_SELECTOR = "input, textarea, select"

/**
 * Scrolls a field to the middle of its full-screen panel when it is off screen or
 * under the pinned footer. Does nothing for a field that is already visible.
 */
export function revealField(field: Element | null) {
  if (!field?.matches(FIELD_SELECTOR)) return
  const panel = field.closest<HTMLElement>("[data-full-screen]")
  if (!panel) return
  const footer = panel.querySelector<HTMLElement>("[data-pinned-footer]")
  if (footer?.contains(field)) return
  const footerHeight = footer?.offsetHeight ?? 0
  const panelBox = panel.getBoundingClientRect()
  const box = field.getBoundingClientRect()
  if (box.top >= panelBox.top && box.bottom <= panelBox.bottom - footerHeight) return
  // Keeps the footer's height out of the area the field is centered in.
  panel.style.scrollPaddingBottom = `${footerHeight}px`
  field.scrollIntoView({ block: "center" })
}

/**
 * Whether a dialog should render full screen right now, and the inline style that
 * sizes it to the visible area (the iOS keyboard overlays the page without
 * shrinking dvh, but it does shrink the visual viewport). Spread `panelProps` on
 * the panel: they keep the focused field in view as the keyboard opens and as
 * focus moves between fields.
 */
export function useFullScreenPanel(enabled: boolean) {
  const isMobile = useIsMobile()
  const isFullScreen = enabled && isMobile
  const visible = useVisualViewport(isFullScreen)
  const style: React.CSSProperties | undefined =
    isFullScreen && visible
      ? { top: visible.top, bottom: "auto", height: visible.height }
      : undefined

  // The panel just changed height (keyboard opened or closed, phone rotated).
  const visibleHeight = visible?.height
  React.useEffect(() => {
    if (visibleHeight !== undefined) revealField(document.activeElement)
  }, [visibleHeight])

  const panelProps = isFullScreen
    ? {
        "data-full-screen": "",
        onFocusCapture: (e: React.FocusEvent) => revealField(e.target),
      }
    : undefined
  return { isFullScreen, style, panelProps }
}
