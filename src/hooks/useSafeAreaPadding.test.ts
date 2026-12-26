import { act, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { useSafeAreaPadding } from "@/hooks/useSafeAreaPadding";

const setInset = (side: string, value: string) =>
  document.documentElement.style.setProperty(`--safe-area-inset-${side}`, value);

describe("useSafeAreaPadding", () => {
  afterEach(() => document.documentElement.removeAttribute("style"));

  it("keeps a small gap when nothing covers the screen's edges", () => {
    const { result } = renderHook(() => useSafeAreaPadding());
    expect(result.current).toEqual({ top: 8, right: 8, bottom: 8, left: 8 });
  });

  it("adds a covered edge to the gap that was asked for", () => {
    setInset("right", "80px");
    const { result } = renderHook(() => useSafeAreaPadding(16));
    expect(result.current).toEqual({ top: 16, right: 96, bottom: 16, left: 16 });
    const { result: perSide } = renderHook(() => useSafeAreaPadding({ right: 4 }));
    expect(perSide.current).toEqual({ top: 0, right: 84, bottom: 0, left: 0 });
  });

  it("follows the edges when the device turns", () => {
    setInset("right", "80px");
    const { result } = renderHook(() => useSafeAreaPadding(0));
    setInset("right", "0px");
    setInset("bottom", "34px");
    act(() => void window.dispatchEvent(new Event("resize")));
    expect(result.current).toEqual({ top: 0, right: 0, bottom: 34, left: 0 });
  });
});
