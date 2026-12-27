import { act, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { FocusTimerNotifier } from "@/components/FocusTimerNotifier";
import { FOCUS_SESSION_KEY, FOCUS_SETTINGS_KEY, beginBreak, beginFocus, getFocusSession } from "@/hooks/useFocusTimer";

const MINUTE = 60_000;
const START = new Date(2026, 11, 28, 9, 0);

const mockToast = vi.hoisted(() => vi.fn());
vi.mock("@/hooks/use-toast", () => ({ toast: mockToast }));

const day = {
  loading: false,
  loadFailed: false,
  isDayStarted: true,
  isDayStale: false,
  currentTask: { title: "Wireframes" } as { title: string } | null,
};
let context = { ...day };
vi.mock("@/hooks/useTimeTracking", () => ({ useTimeTracking: () => context }));

const notify = vi.fn();
let hasFocus = true;

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(START);
  mockToast.mockClear();
  notify.mockClear();
  context = { ...day };
  hasFocus = true;
  vi.spyOn(document, "hasFocus").mockImplementation(() => hasFocus);
  vi.stubGlobal(
    "Notification",
    class {
      static permission = "granted";
      constructor(title: string, options: NotificationOptions) {
        notify(title, options.body);
      }
    },
  );
  localStorage.clear();
  localStorage.setItem(FOCUS_SETTINGS_KEY, JSON.stringify({ isOn: true }));
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const pass = (minutes: number) => act(() => void vi.advanceTimersByTime(minutes * MINUTE));
const titles = () => mockToast.mock.calls.map(([notice]) => notice.title);

describe("FocusTimerNotifier", () => {
  it("says when the break starts and when it is over, and does not start the next focus", () => {
    render(<FocusTimerNotifier />);
    act(beginFocus);
    pass(24);
    expect(mockToast).not.toHaveBeenCalled();
    pass(1);
    expect(titles()).toEqual(["Break until 9:30 AM"]);
    expect(mockToast.mock.calls[0][0].description).toBe("Focus done. Wireframes is still being timed.");
    pass(5);
    expect(titles()).toEqual(["Break until 9:30 AM", "Break over"]);
    pass(60);
    expect(getFocusSession()?.phase).toBe("ready");
    expect(mockToast).toHaveBeenCalledTimes(2);
  });

  it("uses a system notification only while the window isn't in use", () => {
    render(<FocusTimerNotifier />);
    act(beginFocus);
    pass(25);
    expect(notify).not.toHaveBeenCalled();
    hasFocus = false;
    pass(5);
    expect(notify).toHaveBeenCalledExactlyOnceWith("Break over", "Start the next focus when you’re ready.");
  });

  it("still says so in the app when the system refuses the notification", () => {
    vi.stubGlobal(
      "Notification",
      class {
        static permission = "granted";
        constructor() {
          throw new TypeError("Illegal constructor");
        }
      },
    );
    hasFocus = false;
    render(<FocusTimerNotifier />);
    act(beginFocus);
    pass(25);
    expect(titles()).toEqual(["Break until 9:30 AM"]);
  });

  it("gives one notice for everything that ended while the computer was asleep", () => {
    render(<FocusTimerNotifier />);
    act(beginFocus);
    vi.setSystemTime(START.getTime() + 90 * MINUTE);
    act(() => void window.dispatchEvent(new Event("focus")));
    expect(titles()).toEqual(["Break over"]);
  });

  it("picks a session up after a reload", () => {
    act(beginFocus);
    pass(10);
    render(<FocusTimerNotifier />);
    pass(15);
    expect(titles()).toEqual(["Break until 9:30 AM"]);
  });

  it("says nothing about a focus another tab already moved on", () => {
    render(<FocusTimerNotifier />);
    act(beginFocus);
    pass(20);
    localStorage.setItem(
      FOCUS_SESSION_KEY,
      JSON.stringify({ phase: "break", round: 1, startedAt: Date.now(), endsAt: Date.now() + 60 * MINUTE }),
    );
    pass(5);
    expect(mockToast).not.toHaveBeenCalled();
  });

  it("an old notice's Skip break does nothing once a focus is running", () => {
    render(<FocusTimerNotifier />);
    act(beginFocus);
    act(beginBreak);
    act(beginFocus);
    const running = getFocusSession();
    pass(1);
    act(beginFocus);
    expect(getFocusSession()).toEqual(running);
    expect(running?.round).toBe(2);
  });

  it("carries on through a task switch and stops with the day", () => {
    const { rerender } = render(<FocusTimerNotifier />);
    act(beginFocus);
    context = { ...day, currentTask: { title: "Client call" } };
    rerender(<FocusTimerNotifier />);
    pass(25);
    expect(mockToast.mock.calls[0][0].description).toContain("Client call");

    context = { ...day, isDayStarted: false, currentTask: null };
    rerender(<FocusTimerNotifier />);
    expect(getFocusSession()).toBeNull();
    pass(30);
    expect(mockToast).toHaveBeenCalledTimes(1);
  });

  it("keeps the session while the day is still loading, and drops one left from an earlier day", () => {
    act(beginFocus);
    context = { ...day, loading: true, isDayStarted: false };
    const { rerender } = render(<FocusTimerNotifier />);
    expect(getFocusSession()).not.toBeNull();

    context = { ...day, isDayStale: true };
    rerender(<FocusTimerNotifier />);
    expect(getFocusSession()).toBeNull();
    expect(mockToast).not.toHaveBeenCalled();
  });
});
