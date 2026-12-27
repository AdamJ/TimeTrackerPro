/**
 * The focus timer's rules, with no storage or React. It runs beside the task
 * timer and never touches it: a break is not a pause.
 */

export type FocusLength = "focus" | "break" | "longBreak";

export interface FocusSettings {
  isOn: boolean;
  /** Minutes. */
  lengths: Record<FocusLength, number>;
}

/** `ready` is after a break: the next focus waits to be started. */
export type FocusPhase = "focus" | "break" | "ready";

export interface FocusSession {
  phase: FocusPhase;
  /** Which focus this is, or which one the break follows, from 1 to `FOCUS_ROUND`. */
  round: number;
  /** When it started and ends, in epoch milliseconds. For `ready`, both are when the break ended. */
  startedAt: number;
  endsAt: number;
}

/** The break after this many focuses is the long one. */
export const FOCUS_ROUND = 4;

const MINUTE = 60_000;

export const FOCUS_LENGTHS: { id: FocusLength; label: string; minutes: number[] }[] = [
  { id: "focus", label: "Focus", minutes: [15, 20, 25, 30, 45, 50, 60, 90] },
  { id: "break", label: "Break", minutes: [5, 10, 15] },
  { id: "longBreak", label: "Long break", minutes: [10, 15, 20, 30] },
];

export const DEFAULT_FOCUS_SETTINGS: FocusSettings = {
  isOn: false,
  lengths: { focus: 25, break: 5, longBreak: 15 },
};

const parse = (json: string | null): Record<string, unknown> => {
  try {
    const value: unknown = JSON.parse(json ?? "null");
    return value && typeof value === "object" ? (value as Record<string, unknown>) : {};
  } catch {
    return {};
  }
};

/** Settings from storage. Anything missing or not on offer gets its default. */
export const parseFocusSettings = (json: string | null): FocusSettings => {
  const { isOn, lengths } = parse(json);
  const saved = (lengths ?? {}) as Partial<Record<FocusLength, number>>;
  const read = (id: FocusLength) => {
    const minutes = saved[id];
    const offered = FOCUS_LENGTHS.find((length) => length.id === id)?.minutes;
    return minutes !== undefined && offered?.includes(minutes) ? minutes : DEFAULT_FOCUS_SETTINGS.lengths[id];
  };
  return {
    isOn: isOn === true,
    lengths: { focus: read("focus"), break: read("break"), longBreak: read("longBreak") },
  };
};

/** The session from storage, or null when there is none or it can't be read. */
export const parseFocusSession = (json: string | null): FocusSession | null => {
  const { phase, round, startedAt, endsAt } = parse(json);
  if (phase !== "focus" && phase !== "break" && phase !== "ready") return null;
  if (typeof round !== "number" || round < 1 || round > FOCUS_ROUND) return null;
  if (typeof startedAt !== "number" || typeof endsAt !== "number") return null;
  return { phase, round, startedAt, endsAt };
};

export const isLongBreak = (session: FocusSession): boolean =>
  session.phase === "break" && session.round === FOCUS_ROUND;

/** The next focus. The first one of a round when there was no session or the last break was the long one. */
export const startFocus = (
  session: FocusSession | null,
  lengths: FocusSettings["lengths"],
  now: number,
): FocusSession => ({
  phase: "focus",
  round: session ? (session.round % FOCUS_ROUND) + 1 : 1,
  startedAt: now,
  endsAt: now + lengths.focus * MINUTE,
});

/** The break after a focus, whether it ran out or was ended early. */
export const startBreak = (
  session: FocusSession,
  lengths: FocusSettings["lengths"],
  now: number,
): FocusSession => ({
  phase: "break",
  round: session.round,
  startedAt: now,
  endsAt: now + (session.round === FOCUS_ROUND ? lengths.longBreak : lengths.break) * MINUTE,
});

/**
 * Where the session stands at `now`. Worked out from the stored end times, so a
 * window that was suspended, reloaded, or asleep catches up: a break starts when
 * the focus ended, not when that was noticed. Returns the same object when
 * nothing ended.
 */
export const advanceSession = (
  session: FocusSession,
  lengths: FocusSettings["lengths"],
  now: number,
): FocusSession => {
  if (session.phase === "ready" || now < session.endsAt) return session;
  if (session.phase === "break") {
    return { phase: "ready", round: session.round, startedAt: session.endsAt, endsAt: session.endsAt };
  }
  return advanceSession(startBreak(session, lengths, session.endsAt), lengths, now);
};

/** Whole minutes, rounded up, so it says 25 at the start and 1 until the end. */
export const getMinutesLeft = (session: FocusSession, now: number): number =>
  Math.max(0, Math.ceil((session.endsAt - now) / MINUTE));

/** How much of the focus or break is left, from 1 to 0. */
export const getShareLeft = (session: FocusSession, now: number): number => {
  const length = session.endsAt - session.startedAt;
  return length <= 0 ? 0 : Math.min(1, Math.max(0, (session.endsAt - now) / length));
};
