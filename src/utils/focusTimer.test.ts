import { describe, expect, it } from "vitest";
import {
  advanceSession,
  DEFAULT_FOCUS_SETTINGS,
  getMinutesLeft,
  getShareLeft,
  isLongBreak,
  parseFocusSession,
  parseFocusSettings,
  startBreak,
  startFocus,
} from "@/utils/focusTimer";

const MINUTE = 60_000;
const { lengths } = DEFAULT_FOCUS_SETTINGS;
const T0 = new Date(2026, 11, 28, 9, 0).getTime();

describe("a round", () => {
  it("runs a focus into its break, then waits", () => {
    const focus = startFocus(null, lengths, T0);
    expect(focus).toMatchObject({ phase: "focus", round: 1, endsAt: T0 + 25 * MINUTE });
    expect(advanceSession(focus, lengths, T0 + 25 * MINUTE - 1)).toBe(focus);

    const rest = advanceSession(focus, lengths, T0 + 25 * MINUTE);
    expect(rest).toMatchObject({ phase: "break", round: 1, endsAt: T0 + 30 * MINUTE });

    const ready = advanceSession(rest, lengths, T0 + 30 * MINUTE);
    expect(ready.phase).toBe("ready");
    expect(advanceSession(ready, lengths, T0 + 300 * MINUTE)).toBe(ready);
    expect(startFocus(ready, lengths, T0 + 300 * MINUTE).round).toBe(2);
  });

  it("makes the fourth break the long one, then starts over", () => {
    let session = startFocus(null, lengths, T0);
    for (let i = 1; i < 4; i++) {
      expect(isLongBreak(startBreak(session, lengths, T0))).toBe(false);
      session = startFocus(startBreak(session, lengths, T0), lengths, T0);
    }
    const rest = startBreak(session, lengths, T0);
    expect(isLongBreak(rest)).toBe(true);
    expect(rest.endsAt).toBe(T0 + 15 * MINUTE);
    expect(startFocus(rest, lengths, T0).round).toBe(1);
  });

  it("starts the break when the focus ended, however late that is noticed", () => {
    const focus = startFocus(null, lengths, T0);
    expect(advanceSession(focus, lengths, T0 + 27 * MINUTE)).toMatchObject({
      phase: "break",
      endsAt: T0 + 30 * MINUTE,
    });
    expect(advanceSession(focus, lengths, T0 + 600 * MINUTE).phase).toBe("ready");
  });
});

describe("time left", () => {
  const focus = startFocus(null, lengths, T0);

  it("rounds up to whole minutes and never goes below zero", () => {
    expect(getMinutesLeft(focus, T0)).toBe(25);
    expect(getMinutesLeft(focus, T0 + 1)).toBe(25);
    expect(getMinutesLeft(focus, T0 + 24.5 * MINUTE)).toBe(1);
    expect(getMinutesLeft(focus, T0 + 40 * MINUTE)).toBe(0);
  });

  it("is a share between 1 and 0", () => {
    expect(getShareLeft(focus, T0 - MINUTE)).toBe(1);
    expect(getShareLeft(focus, T0 + 12.5 * MINUTE)).toBe(0.5);
    expect(getShareLeft(focus, T0 + 40 * MINUTE)).toBe(0);
  });
});

describe("reading what was stored", () => {
  it("is off with the usual lengths when nothing, or nothing readable, is there", () => {
    for (const json of [null, "", "nope", "5", "[]"]) {
      expect(parseFocusSettings(json)).toEqual(DEFAULT_FOCUS_SETTINGS);
      expect(parseFocusSession(json)).toBeNull();
    }
  });

  it("keeps lengths that are on offer and replaces the others", () => {
    expect(
      parseFocusSettings(JSON.stringify({ isOn: true, lengths: { focus: 50, break: 0, longBreak: "20" } })),
    ).toEqual({ isOn: true, lengths: { focus: 50, break: 5, longBreak: 15 } });
  });

  it("drops a session that makes no sense", () => {
    const focus = startFocus(null, lengths, T0);
    expect(parseFocusSession(JSON.stringify(focus))).toEqual(focus);
    expect(parseFocusSession(JSON.stringify({ ...focus, phase: "nap" }))).toBeNull();
    expect(parseFocusSession(JSON.stringify({ ...focus, round: 9 }))).toBeNull();
    expect(parseFocusSession(JSON.stringify({ ...focus, endsAt: undefined }))).toBeNull();
  });
});
