import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from "react";
import {
  type FocusLength,
  type FocusSession,
  type FocusSettings,
  parseFocusSession,
  parseFocusSettings,
  startBreak,
  startFocus,
} from "@/utils/focusTimer";

export const FOCUS_SETTINGS_KEY = "timetracker_focus_settings";
export const FOCUS_SESSION_KEY = "timetracker_focus_session";
const CHANGED_EVENT = "timetracker:focus-timer-changed";

const read = (key: string): string | null => {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
};

const write = (key: string, value: FocusSettings | FocusSession | null) => {
  try {
    if (value) localStorage.setItem(key, JSON.stringify(value));
    else localStorage.removeItem(key);
  } catch {
    // Storage is unavailable or full, so the timer stays as it was.
  }
  window.dispatchEvent(new Event(CHANGED_EVENT));
};

// The "storage" event only fires in other tabs, so this one gets its own.
const subscribe = (onChange: () => void) => {
  window.addEventListener("storage", onChange);
  window.addEventListener(CHANGED_EVENT, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(CHANGED_EVENT, onChange);
  };
};

const readSettings = () => read(FOCUS_SETTINGS_KEY);
const readSession = () => read(FOCUS_SESSION_KEY);

// These read storage when they run, so a button on an old notice acts on what
// is true now, also when another tab changed it.
export const getFocusSettings = () => parseFocusSettings(readSettings());
export const getFocusSession = () => parseFocusSession(readSession());
export const setFocusSession = (session: FocusSession | null) => write(FOCUS_SESSION_KEY, session);

/** Starts the next focus, also from a break. Does nothing during a focus. */
export const beginFocus = () => {
  const session = getFocusSession();
  if (session?.phase === "focus") return;
  setFocusSession(startFocus(session, getFocusSettings().lengths, Date.now()));
};

/** Ends the focus early and starts its break. */
export const beginBreak = () => {
  const session = getFocusSession();
  if (session?.phase !== "focus") return;
  setFocusSession(startBreak(session, getFocusSettings().lengths, Date.now()));
};

export const stopFocusTimer = () => {
  if (readSession() !== null) setFocusSession(null);
};

/**
 * The focus timer, kept on this device only. `FocusTimerNotifier` moves it on
 * when a focus or break ends.
 */
export function useFocusTimer() {
  const settingsJson = useSyncExternalStore(subscribe, readSettings);
  const sessionJson = useSyncExternalStore(subscribe, readSession);
  const settings = useMemo(() => parseFocusSettings(settingsJson), [settingsJson]);
  const session = useMemo(() => parseFocusSession(sessionJson), [sessionJson]);

  const setIsOn = useCallback((isOn: boolean) => {
    write(FOCUS_SETTINGS_KEY, { ...getFocusSettings(), isOn });
    if (!isOn) stopFocusTimer();
  }, []);

  /** Used from the next focus or break on. */
  const setLength = useCallback((id: FocusLength, minutes: number) => {
    const current = getFocusSettings();
    write(FOCUS_SETTINGS_KEY, { ...current, lengths: { ...current.lengths, [id]: minutes } });
  }, []);

  return { settings, session: settings.isOn ? session : null, setIsOn, setLength };
}

/** The current time, updated each time the session has one minute less left. */
export function useFocusClock(session: FocusSession | null): number {
  const [now, setNow] = useState(Date.now);
  const endsAt = session && session.phase !== "ready" ? session.endsAt : null;

  useEffect(() => {
    if (endsAt === null) return;
    let timer: number;
    const tick = () => {
      const time = Date.now();
      setNow(time);
      if (time < endsAt) timer = window.setTimeout(tick, (endsAt - time) % 60_000 || 60_000);
    };
    tick();
    return () => window.clearTimeout(timer);
  }, [endsAt]);

  // A session can start after the last tick.
  return session ? Math.max(now, session.startedAt) : now;
}
