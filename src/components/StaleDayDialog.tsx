import React, { useEffect, useRef, useState } from "react";
import { TriangleAlert } from "lucide-react";
import { DiscardDayButton } from "@/components/DiscardDayButton";
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { TimePicker } from "@/components/ui/scroll-time-picker";
import { useTimeTracking } from "@/hooks/useTimeTracking";
import { formatClock } from "@/utils/archiveUtils";
import { getTotalDayDuration } from "@/utils/calculationUtils";
import { formatDuration, roundToNearest15Minutes } from "@/utils/timeUtil";

const DAY_NAME = new Intl.DateTimeFormat("en-US", { weekday: "long", month: "long", day: "numeric" });

/**
 * A day from an earlier date that was never ended. It asks when the work
 * stopped and never guesses. There is no way to put it off, so it isn't a
 * `FormDialog`, but it looks like one (`src/styles/entity-form.css`).
 */
export const StaleDayDialog: React.FC = () => {
  const { isDayStale, dayStartTime, currentTask, tasks, endDay, discardDay } = useTimeTracking();
  const [time, setTime] = useState("");
  const [triedToEnd, setTriedToEnd] = useState(false);
  const timeRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!isDayStale) return;
    setTime("");
    setTriedToEnd(false);
  }, [isDayStale]);

  if (!dayStartTime) return null;

  // The day can't end before something already recorded in it.
  const earliest = new Date(
    Math.max(
      dayStartTime.getTime(),
      currentTask?.startTime.getTime() ?? 0,
      ...tasks.map((task) => task.endTime?.getTime() ?? 0)
    )
  );
  let end: Date | null = null;
  if (time) {
    const [hours, minutes] = time.split(":").map(Number);
    end = new Date(dayStartTime);
    end.setHours(hours, minutes, 0, 0);
  }
  const isTooEarly = end !== null && end < roundToNearest15Minutes(earliest) && end < earliest;
  const error = isTooEarly
    ? `Pick ${formatClock(earliest)} or later`
    : triedToEnd && !end
      ? "Pick a time"
      : "";
  // As `endDay` will count it.
  const roundedEnd = end && new Date(Math.max(roundToNearest15Minutes(end).getTime(), earliest.getTime()));

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!end || isTooEarly) {
      setTriedToEnd(true);
      timeRef.current?.focus();
      return;
    }
    endDay(end);
  };

  return (
    <AlertDialog open={isDayStale}>
      <AlertDialogContent
        data-title-bar=""
        className="gap-0 overflow-hidden outline-none p-0 md:flex md:flex-col md:max-h-[calc(100dvh-1.5rem)] md:max-w-[32.5rem] md:p-0"
        onOpenAutoFocus={(e) => {
          e.preventDefault();
          (e.currentTarget as HTMLElement).focus();
        }}
      >
        <AlertDialogHeader className="space-y-0 text-left">
          <AlertDialogTitle className="text-2xl leading-[1.2] tracking-normal">Unfinished work day</AlertDialogTitle>
        </AlertDialogHeader>
        <form onSubmit={handleSubmit} noValidate className="flex min-h-0 flex-1 flex-col">
          <div data-slot="form-fields">
            <div>
              <h3 className="text-2xl leading-tight font-semibold">{DAY_NAME.format(dayStartTime)}</h3>
              <AlertDialogDescription className="mt-1.5 text-base text-foreground">
                This day was never ended. It started at {formatClock(dayStartTime)}
                {currentTask && `, and ${currentTask.title} has been running since ${formatClock(currentTask.startTime)}`}.
              </AlertDialogDescription>
            </div>
            <div data-slot="entity-pair">
              <div data-slot="entity-field">
                <Label htmlFor="stale-end-time">When did you stop?</Label>
                <div data-slot="entity-input">
                  <TimePicker
                    ref={timeRef}
                    id="stale-end-time"
                    value={time}
                    onValueChange={setTime}
                    aria-invalid={!!error}
                    aria-describedby={error ? "stale-end-time-error" : undefined}
                  />
                </div>
                {error && (
                  <p id="stale-end-time-error" data-slot="field-error" role="alert">
                    <TriangleAlert aria-hidden="true" />
                    {error}
                  </p>
                )}
              </div>
              <div data-slot="form-total" role="status">
                <span>That makes</span>
                <strong>{roundedEnd && !isTooEarly ? formatDuration(getTotalDayDuration(tasks, currentTask, roundedEnd)) : "…"}</strong>
              </div>
            </div>
          </div>
          <AlertDialogFooter className="static m-0 gap-3 border-t p-0 sm:space-x-0">
            {/* The task left running has no real end yet, so only finished time is counted. */}
            <DiscardDayButton
              taskCount={tasks.length}
              trackedMs={getTotalDayDuration(tasks, null, new Date())}
              onDiscard={discardDay}
            />
            <Button type="submit" onMouseDown={(e) => e.preventDefault()}>
              End day
            </Button>
          </AlertDialogFooter>
        </form>
      </AlertDialogContent>
    </AlertDialog>
  );
};
