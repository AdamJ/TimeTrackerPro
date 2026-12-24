import React, { useEffect, useRef, useState } from "react";
import { CalendarDays, Check, ChevronDown, ChevronLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { listWrittenKinds } from "@/hooks/useReportStorage";
import type { WeekGroup } from "@/utils/reportUtils";
import { formatWeekName, getRelativeWeekName, getReportKey, getReportKind, getWorkDuration } from "@/utils/reportWeeks";
import { formatDuration } from "@/utils/timeUtil";

interface WeekMenuProps {
  weeks: WeekGroup[];
  week: WeekGroup;
  onSelectWeek: (week: WeekGroup) => void;
  /** "YYYY-MM-DD" values, both included. */
  onSelectDates: (from: string, to: string) => void;
}

const describeWritten = (week: WeekGroup) =>
  listWrittenKinds(getReportKey(week))
    .map(({ tone, project }) => `${getReportKind(tone).name}${project ? ` for ${project}` : ""}`)
    .join(", ");

const DatesForm: React.FC<{ onSubmit: (from: string, to: string) => void; onBack: () => void }> = ({
  onSubmit,
  onBack,
}) => {
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [error, setError] = useState("");
  const fromRef = useRef<HTMLInputElement>(null);
  const toRef = useRef<HTMLInputElement>(null);

  useEffect(() => fromRef.current?.focus(), []);

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!from || !to) {
      setError("Choose both dates.");
      (from ? toRef : fromRef).current?.focus();
    } else if (to < from) {
      setError("The last day is before the first.");
      toRef.current?.focus();
    } else {
      onSubmit(from, to);
    }
  };
  const errorProps = error ? { "aria-invalid": true, "aria-describedby": "report-dates-error" } : {};

  return (
    <form noValidate onSubmit={handleSubmit} data-slot="report-dates">
      <div>
        <Label htmlFor="report-from">First day</Label>
        <Input ref={fromRef} id="report-from" type="date" value={from} onChange={(e) => setFrom(e.target.value)} {...errorProps} />
      </div>
      <div>
        <Label htmlFor="report-to">Last day</Label>
        <Input ref={toRef} id="report-to" type="date" value={to} onChange={(e) => setTo(e.target.value)} {...errorProps} />
      </div>
      <p id="report-dates-error" role="alert">
        {error}
      </p>
      <Button type="button" variant="ghost" onClick={onBack}>
        <ChevronLeft aria-hidden="true" />
        Weeks
      </Button>
      <Button type="submit">Show dates</Button>
    </form>
  );
};

/** The week's name, which opens the list of weeks and the form for custom dates. */
export const WeekMenu: React.FC<WeekMenuProps> = ({ weeks, week, onSelectWeek, onSelectDates }) => {
  const [isOpen, setIsOpen] = useState(false);
  const [isChoosingDates, setIsChoosingDates] = useState(false);
  const datesButtonRef = useRef<HTMLButtonElement>(null);
  const currentKey = getReportKey(week);

  const handleOpenChange = (open: boolean) => {
    setIsOpen(open);
    if (open) setIsChoosingDates(false);
  };

  return (
    <Popover open={isOpen} onOpenChange={handleOpenChange}>
      <h2 data-slot="report-week-name">
        <PopoverTrigger>
          {formatWeekName(week)}
          <ChevronDown aria-hidden="true" />
          <span className="sr-only">Choose another week</span>
        </PopoverTrigger>
      </h2>
      <PopoverContent
        align="start"
        collisionPadding={16}
        aria-label="Choose a week"
        className="flex max-h-(--radix-popover-content-available-height) w-100 max-w-[calc(100vw-2rem)] flex-col gap-0 overflow-hidden rounded-[16px] border-2 p-0 text-base shadow-none ring-0 motion-reduce:animate-none"
      >
        {isChoosingDates ? (
          <DatesForm
            onSubmit={(from, to) => {
              onSelectDates(from, to);
              setIsOpen(false);
            }}
            onBack={() => {
              setIsChoosingDates(false);
              requestAnimationFrame(() => datesButtonRef.current?.focus());
            }}
          />
        ) : (
          <>
            <ul data-slot="report-weeks">
              {weeks.map((w) => {
                const key = getReportKey(w);
                const relative = getRelativeWeekName(w);
                const written = describeWritten(w);
                return (
                  <li key={key}>
                    <button
                      type="button"
                      aria-current={key === currentKey || undefined}
                      onClick={() => {
                        onSelectWeek(w);
                        setIsOpen(false);
                      }}
                    >
                      <span data-part="name">
                        {relative && <span>{relative} </span>}
                        <span>{formatWeekName(w)}</span>
                      </span>{" "}
                      <span data-part="time">{formatDuration(getWorkDuration(w))}</span>
                      {written && (
                        <span data-part="written">
                          <Check aria-hidden="true" />
                          <span className="sr-only">Written: </span>
                          {written}
                        </span>
                      )}
                    </button>
                  </li>
                );
              })}
            </ul>
            <button ref={datesButtonRef} type="button" data-slot="report-dates-button" onClick={() => setIsChoosingDates(true)}>
              <CalendarDays aria-hidden="true" />
              Custom dates
            </button>
          </>
        )}
      </PopoverContent>
    </Popover>
  );
};
