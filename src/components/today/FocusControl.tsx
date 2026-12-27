import React, { useRef, useState } from "react";
import { Coffee, SkipForward, Timer, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Popover, PopoverAnchor, PopoverContent } from "@/components/ui/popover";
import { beginBreak, beginFocus, stopFocusTimer, useFocusClock, useFocusTimer } from "@/hooks/useFocusTimer";
import {
  FOCUS_ROUND,
  type FocusSession,
  getMinutesLeft,
  getShareLeft,
  isLongBreak,
} from "@/utils/focusTimer";
import { splitClockTime } from "@/utils/timeUtil";

const TimeLeftRing = ({ share }: { share: number }) => (
  <svg data-slot="focus-ring" aria-hidden="true" viewBox="0 0 22 22">
    <circle data-part="track" cx="11" cy="11" r="8.5" />
    <circle
      data-part="left"
      cx="11"
      cy="11"
      r="8.5"
      pathLength={100}
      strokeDasharray={`${share * 100} 100`}
      transform="rotate(-90 11 11)"
    />
  </svg>
);

const STOPS = [
  { x: 10, y: 22 },
  { x: 87, y: 12 },
  { x: 164, y: 22 },
  { x: 242, y: 12 },
];

/** The four focuses of a round as stops on a trail. Decorative: the heading says which one it is. */
const RoundTrail = ({ session }: { session: FocusSession }) => (
  <svg data-slot="focus-trail" aria-hidden="true" viewBox="0 0 252 34">
    <path d="M10 22C50 22 50 12 87 12S130 24 164 22S210 10 242 12" />
    {STOPS.map(({ x, y }, i) => {
      const isCurrent = i + 1 === session.round && session.phase === "focus";
      const isDone = i + 1 <= session.round && !isCurrent;
      return (
        <React.Fragment key={x}>
          <circle data-part={isDone ? "done" : "stop"} cx={x} cy={y} r={isCurrent ? 9 : 7} />
          {isCurrent && <circle data-part="now" cx={x} cy={y} r={4} />}
        </React.Fragment>
      );
    })}
  </svg>
);

/**
 * The focus timer on the running task: starts a focus, then shows the minutes
 * left and opens what can be done. Nothing when it's off in Settings. One button
 * stays in place throughout, so keyboard focus is never lost. Styled in `src/styles/focus.css`.
 */
export const FocusControl: React.FC = () => {
  const { settings, session } = useFocusTimer();
  const now = useFocusClock(session);
  const [isOpen, setIsOpen] = useState(false);
  const button = useRef<HTMLButtonElement>(null);

  if (!settings.isOn) return null;

  const running = session && session.phase !== "ready" ? session : null;
  // The panel closes with the break; without this a focus started from the notice would open it again.
  if (!running && isOpen) setIsOpen(false);

  const isFocus = running?.phase === "focus";
  const minutes = running && getMinutesLeft(running, now);
  const until = running && splitClockTime(new Date(running.endsAt));

  const closeThen = (action: () => void) => () => {
    setIsOpen(false);
    action();
  };

  return (
    <div data-slot="focus-control" data-phase={session?.phase}>
      <Popover open={isOpen} onOpenChange={setIsOpen}>
        <PopoverAnchor asChild>
          <button
            ref={button}
            type="button"
            aria-haspopup={running ? "dialog" : undefined}
            aria-expanded={running ? isOpen : undefined}
            onClick={() => (running ? setIsOpen(!isOpen) : closeThen(beginFocus)())}
          >
            {running ? (
              <>
                <TimeLeftRing share={getShareLeft(running, now)} />
                <strong>{isFocus ? "Focus" : "Break"}</strong>{" "}
                <span>
                  {minutes} min <span data-part="wide">left</span>
                </span>
              </>
            ) : (
              <>
                <Timer aria-hidden="true" />
                {session && <span data-part="wide">Break over</span>}{" "}
                <strong>Start focus</strong>
              </>
            )}
          </button>
        </PopoverAnchor>
        {running && until && (
          <PopoverContent
            data-slot="focus-panel"
            align="end"
            aria-label="Focus timer"
            className="w-[17.5rem] gap-3 rounded-[16px] border-2 border-border p-4 shadow-none"
            // The button opens and closes it; without this a press would close it, then open it again.
            onInteractOutside={(event) => {
              if (button.current?.contains(event.target as Node)) event.preventDefault();
            }}
            onCloseAutoFocus={(event) => {
              event.preventDefault();
              button.current?.focus();
            }}
            // Keeps the task's own right-click menu from opening under it.
            onContextMenu={(event) => event.stopPropagation()}
          >
            <div>
              <h3>{isFocus ? `Focus ${running.round} of ${FOCUS_ROUND}` : isLongBreak(running) ? "Long break" : "Short break"}</h3>
              <p>
                {minutes} min left, until {until.time} {until.period}
              </p>
            </div>
            <RoundTrail session={running} />
            <p>Your task is still being timed.</p>
            <div data-part="actions">
              <Button variant="outline" className="h-11 flex-1 border" onClick={closeThen(isFocus ? beginBreak : beginFocus)}>
                {isFocus ? <Coffee aria-hidden="true" /> : <SkipForward aria-hidden="true" />}
                {isFocus ? "Break now" : "Skip break"}
              </Button>
              <Button variant="ghost" className="h-11" aria-label="Stop the focus timer" onClick={closeThen(stopFocusTimer)}>
                <X aria-hidden="true" />
                Stop
              </Button>
            </div>
          </PopoverContent>
        )}
      </Popover>
    </div>
  );
};
