// No UI. Mounted once at the app shell: moves the focus timer on when a focus
// or break ends, says so, and stops it with the day.
import { useEffect } from "react";
import { ToastAction } from "@/components/ui/toast";
import { toast } from "@/hooks/use-toast";
import {
  beginFocus,
  getFocusSession,
  getFocusSettings,
  setFocusSession,
  stopFocusTimer,
  useFocusTimer,
} from "@/hooks/useFocusTimer";
import { useTimeTracking } from "@/hooks/useTimeTracking";
import { showSystemNotification } from "@/lib/systemNotifications";
import { advanceSession, type FocusSession, isLongBreak } from "@/utils/focusTimer";
import { splitClockTime } from "@/utils/timeUtil";

const NOTICE_MS = 10_000;

const say = (session: FocusSession, taskTitle?: string) => {
  const isBreak = session.phase === "break";
  const { time, period } = splitClockTime(new Date(session.endsAt));
  const title = isBreak ? `${isLongBreak(session) ? "Long break" : "Break"} until ${time} ${period}` : "Break over";
  const body = isBreak
    ? `Focus done.${taskTitle ? ` ${taskTitle} is still being timed.` : ""}`
    : "Start the next focus when you’re ready.";
  const action = isBreak ? "Skip break" : "Start focus";

  toast({
    title,
    description: body,
    duration: NOTICE_MS,
    action: (
      <ToastAction altText={action} onClick={beginFocus} className="h-11">
        {action}
      </ToastAction>
    ),
  });
  // The window can be in view behind another one, so this asks for focus, not visibility.
  if (document.hidden || !document.hasFocus()) showSystemNotification(title, body, "timetracker-focus-timer");
};

export const FocusTimerNotifier = () => {
  const { session } = useFocusTimer();
  const { loading, loadFailed, isDayStarted, isDayStale, currentTask } = useTimeTracking();
  const isDayOver = !loading && !loadFailed && (!isDayStarted || isDayStale);
  const taskTitle = currentTask?.title;

  useEffect(() => {
    if (isDayOver) stopFocusTimer();
  }, [isDayOver, session]);

  const endsAt = session && session.phase !== "ready" ? session.endsAt : null;

  useEffect(() => {
    if (endsAt === null || loading || isDayOver) return;

    const check = () => {
      // Read again: another tab may have moved it on and said so already.
      const current = getFocusSession();
      if (!current) return;
      const next = advanceSession(current, getFocusSettings().lengths, Date.now());
      if (next === current) return;
      setFocusSession(next);
      say(next, taskTitle);
    };

    const timer = window.setTimeout(check, Math.max(0, endsAt - Date.now()));
    // After sleep or a suspended window the timer above can be late.
    window.addEventListener("focus", check);
    document.addEventListener("visibilitychange", check);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("focus", check);
      document.removeEventListener("visibilitychange", check);
    };
  }, [endsAt, loading, isDayOver, taskTitle]);

  return null;
};
