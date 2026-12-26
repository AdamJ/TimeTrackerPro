import React, { useEffect, useState } from "react";
import { TriangleAlert } from "lucide-react";
import { FormDialog } from "@/components/FormDialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { TimePicker } from "@/components/ui/scroll-time-picker";
import { parseLocalDate, toLocalDateString } from "@/utils/initiativeUtils";
import { formatTimeForInput, roundToNearest15Minutes } from "@/utils/timeUtil";

interface StartDayDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onStartDay: (date: Date) => void;
}

/** Starts the day at a time other than now. */
export const StartDayDialog: React.FC<StartDayDialogProps> = ({ isOpen, onClose, onStartDay }) => {
  const [date, setDate] = useState("");
  const [time, setTime] = useState("");
  const [error, setError] = useState("");
  // Just before midnight, "now" rounds to tomorrow.
  const latestDate = toLocalDateString(roundToNearest15Minutes(new Date()));

  useEffect(() => {
    if (!isOpen) return;
    const now = roundToNearest15Minutes(new Date());
    setDate(toLocalDateString(now));
    setTime(formatTimeForInput(now));
    setError("");
  }, [isOpen]);

  const handleSubmit = () => {
    if (!date || date > latestDate) {
      setError(date ? "Pick today or an earlier day" : "Pick a day");
      document.getElementById("start-day-date")?.focus();
      return;
    }
    const [hours, minutes] = time.split(":").map(Number);
    const start = parseLocalDate(date);
    start.setHours(hours, minutes, 0, 0);
    onStartDay(start);
    onClose();
  };

  return (
    <FormDialog
      open={isOpen}
      onClose={onClose}
      title="Start your day"
      description="Pick the day and time you started working."
      submitLabel="Start day"
      titleBar
      onSubmit={handleSubmit}
    >
      <div data-slot="entity-pair">
        <div data-slot="entity-field">
          <Label htmlFor="start-day-date">Day</Label>
          <div data-slot="entity-input">
            <Input
              id="start-day-date"
              type="date"
              max={latestDate}
              value={date}
              onChange={(e) => {
                setDate(e.target.value);
                setError("");
              }}
              aria-invalid={!!error}
              aria-describedby={error ? "start-day-date-error" : undefined}
            />
          </div>
          {error && (
            <p id="start-day-date-error" data-slot="field-error" role="alert">
              <TriangleAlert aria-hidden="true" />
              {error}
            </p>
          )}
        </div>
        <div data-slot="entity-field">
          <Label htmlFor="start-day-time">Start time</Label>
          <div data-slot="entity-input">
            <TimePicker id="start-day-time" value={time} onValueChange={setTime} />
          </div>
        </div>
      </div>
      <p className="text-sm text-muted-foreground">
        Already been working? Pick when you began, then add what you did.
      </p>
    </FormDialog>
  );
};
