import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it } from "vitest";
import { FocusControl } from "@/components/today/FocusControl";
import { beginFocus, FOCUS_SETTINGS_KEY, getFocusSession, setFocusSession } from "@/hooks/useFocusTimer";

const MINUTE = 60_000;

const inBreak = (round: number) => {
  const now = Date.now();
  setFocusSession({ phase: "break", round, startedAt: now, endsAt: now + 5 * MINUTE });
};

describe("FocusControl", () => {
  beforeEach(() => {
    localStorage.clear();
    localStorage.setItem(FOCUS_SETTINGS_KEY, JSON.stringify({ isOn: true }));
  });

  it("is not there when the focus timer is off", () => {
    localStorage.clear();
    const { container } = render(<FocusControl />);
    expect(container).toBeEmptyDOMElement();
  });

  it("starts a focus in one press, then opens what can be done", async () => {
    const user = userEvent.setup();
    render(<FocusControl />);
    await user.click(screen.getByRole("button", { name: "Start focus" }));
    const button = screen.getByRole("button", { name: "Focus 25 min left" });
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();

    await user.click(button);
    expect(screen.getByRole("dialog", { name: "Focus timer" })).toHaveTextContent("Focus 1 of 4");
    await user.click(button);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("takes a break early and returns focus to the button", async () => {
    const user = userEvent.setup();
    render(<FocusControl />);
    act(beginFocus);
    await user.click(screen.getByRole("button", { name: /^Focus/ }));
    await user.click(screen.getByRole("button", { name: "Break now" }));
    const button = screen.getByRole("button", { name: "Break 5 min left" });
    expect(button).toHaveFocus();
    expect(getFocusSession()).toMatchObject({ phase: "break", round: 1 });
  });

  it("skips a break into the next focus, and stops", async () => {
    const user = userEvent.setup();
    render(<FocusControl />);
    act(() => inBreak(2));
    await user.click(screen.getByRole("button", { name: /^Break/ }));
    expect(screen.getByRole("dialog")).toHaveTextContent("Short break");
    await user.click(screen.getByRole("button", { name: "Skip break" }));
    expect(getFocusSession()).toMatchObject({ phase: "focus", round: 3 });

    await user.click(screen.getByRole("button", { name: /^Focus/ }));
    await user.click(screen.getByRole("button", { name: "Stop the focus timer" }));
    expect(getFocusSession()).toBeNull();
    expect(screen.getByRole("button", { name: "Start focus" })).toHaveFocus();
  });

  it("names the long break", async () => {
    render(<FocusControl />);
    act(() => inBreak(4));
    await userEvent.click(screen.getByRole("button", { name: /^Break/ }));
    expect(screen.getByRole("dialog")).toHaveTextContent("Long break");
  });

  it("closes its panel with the break, and a focus started from the notice doesn't open it again", async () => {
    render(<FocusControl />);
    act(() => inBreak(1));
    await userEvent.click(screen.getByRole("button", { name: /^Break/ }));
    act(() => setFocusSession({ phase: "ready", round: 1, startedAt: Date.now(), endsAt: Date.now() }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Break over Start focus" })).toBeInTheDocument();
    act(beginFocus);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });
});
