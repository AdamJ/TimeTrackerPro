import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { Link } from "react-router-dom";
import { Plus } from "lucide-react";
import { ArchiveControls, type ArchiveFilters } from "@/components/archive/ArchiveControls";
import { ArchiveDay } from "@/components/archive/ArchiveDay";
import { ArchiveEditor } from "@/components/archive/ArchiveEditor";
import { BackdatedEntryDialog } from "@/components/BackdatedEntryDialog";
import { OlderDays } from "@/components/OlderDays";
import { PageLayout } from "@/components/PageLayout";
import { ReturnFocus } from "@/components/ReturnFocus";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import type { DayRecord } from "@/contexts/TimeTrackingContext";
import { toast } from "@/hooks/use-toast";
import { useTimeTracking } from "@/hooks/useTimeTracking";
import { useUndoableDelete } from "@/hooks/useUndoableDelete";
import {
  ALL_DATES,
  countDays,
  countTasks,
  CUSTOM_DATES,
  formatClock,
  formatDayShort,
  formatMoney,
  formatMonth,
  getArchiveMonths,
  getHourWindow,
  getMonthKey,
  groupByWeek,
  isInPeriod,
  type ArchivePeriod,
  type DateRange,
} from "@/utils/archiveUtils";
import { getDayStats } from "@/utils/calculationUtils";
import { formatDuration } from "@/utils/timeUtil";

const NO_FILTERS: ArchiveFilters = { project: "", category: "" };

const Archive: React.FC = () => {
  const {
    archivedDays,
    archiveSince,
    projects,
    categories,
    isDayStarted,
    tasks,
    loading,
    restoreArchivedDay,
    deleteArchivedDay,
    restoreDeletedArchivedDay,
  } = useTimeTracking();
  const { confirmDelete } = useUndoableDelete<DayRecord>();

  const [chosenPeriod, setChosenPeriod] = useState<ArchivePeriod | null>(null);
  const [range, setRange] = useState<DateRange>({ from: "", to: "" });
  const [filters, setFilters] = useState<ArchiveFilters>(NO_FILTERS);
  // Null until a day is opened or closed by hand; the newest day is open until then.
  const [openIds, setOpenIds] = useState<string[] | null>(null);
  const [editing, setEditing] = useState<{ day: DayRecord; taskId?: string } | null>(null);
  const [saved, setSaved] = useState<{ dayId: string; name: string; at: Date } | null>(null);
  const [confirming, setConfirming] = useState<{ action: "reopen" | "delete"; day: DayRecord } | null>(null);
  const [isAdding, setIsAdding] = useState(false);
  // The days that existed when Add past day opened, to find the one it adds.
  const [idsBeforeAdding, setIdsBeforeAdding] = useState<Set<string> | null>(null);
  const [isPrinting, setIsPrinting] = useState(false);
  const daysRef = useRef<HTMLDivElement>(null);
  const isRemovingRef = useRef(false);

  const projectMap = useMemo(() => new Map(projects.map((p) => [p.name, p])), [projects]);
  const categoryMap = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories]);

  // The latest month with days, unless something else was chosen and still exists.
  const months = useMemo(() => getArchiveMonths(archivedDays), [archivedDays]);
  const period =
    chosenPeriod && (chosenPeriod === ALL_DATES || chosenPeriod === CUSTOM_DATES || months.includes(chosenPeriod))
      ? chosenPeriod
      : months[0] ?? ALL_DATES;

  const periodDays = useMemo(
    () => archivedDays.filter((day) => isInPeriod(day, period, range)),
    [archivedDays, period, range]
  );
  const days = useMemo(
    () =>
      periodDays
        .filter(
          (day) =>
            (!filters.project || day.tasks.some((task) => task.project === filters.project)) &&
            (!filters.category || day.tasks.some((task) => task.category === filters.category))
        )
        .sort((a, b) => b.startTime.getTime() - a.startTime.getTime()),
    [periodDays, filters]
  );
  const weeks = useMemo(() => groupByWeek(days), [days]);
  const hours = useMemo(() => getHourWindow(days), [days]);
  const statsById = useMemo(
    () => new Map(days.map((day) => [day.id, getDayStats(day, projectMap, categoryMap)])),
    [days, projectMap, categoryMap]
  );
  const sum = (list: DayRecord[], key: "totalMs" | "billableMs" | "nonBillableMs" | "revenue") =>
    list.reduce((total, day) => total + (statsById.get(day.id)?.[key] ?? 0), 0);

  const newestId = days[0]?.id;
  const isOpen = (dayId: string) => isPrinting || (openIds ? openIds.includes(dayId) : dayId === newestId);

  const toggleDay = useCallback(
    (dayId: string) =>
      setOpenIds((current) => {
        const open = current ?? (newestId ? [newestId] : []);
        return open.includes(dayId) ? open.filter((id) => id !== dayId) : [...open, dayId];
      }),
    [newestId]
  );
  const showPeriod = (next: ArchivePeriod) => {
    setChosenPeriod(next);
    setOpenIds(null);
  };

  // Printed pages show every listed day in full.
  useEffect(() => {
    const start = () => flushSync(() => setIsPrinting(true));
    const stop = () => setIsPrinting(false);
    window.addEventListener("beforeprint", start);
    window.addEventListener("afterprint", stop);
    return () => {
      window.removeEventListener("beforeprint", start);
      window.removeEventListener("afterprint", stop);
    };
  }, []);

  // A day just added can be in a month that isn't showing, so go to it.
  useEffect(() => {
    if (!idsBeforeAdding) return;
    const added = archivedDays.find((day) => !idsBeforeAdding.has(day.id));
    if (!added) return;
    setIdsBeforeAdding(null);
    setFilters(NO_FILTERS);
    setChosenPeriod(getMonthKey(added.startTime));
    setOpenIds([added.id]);
  }, [archivedDays, idsBeforeAdding]);

  const openAdd = useCallback(() => {
    setIdsBeforeAdding(new Set(archivedDays.map((day) => day.id)));
    setIsAdding(true);
  }, [archivedDays]);
  const closeAdd = () => {
    setIdsBeforeAdding(null);
    setIsAdding(false);
  };

  const openEditor = useCallback((day: DayRecord, taskId?: string) => setEditing({ day, taskId }), []);
  const handleSaved = (day: DayRecord) => {
    setSaved({ dayId: day.id, name: formatDayShort(day.startTime), at: new Date() });
    setOpenIds((current) => [...new Set([...(current ?? (newestId ? [newestId] : [])), day.id])]);
    setEditing(null);
  };
  const savedElsewhere = saved && !days.some((day) => day.id === saved.dayId);

  const reopen = useCallback(
    (day: DayRecord) => {
      restoreArchivedDay(day.id);
      toast({ title: `${formatDayShort(day.startTime)} is open again`, description: "Find it on the Dashboard." });
      isRemovingRef.current = true;
    },
    [restoreArchivedDay]
  );
  const requestReopen = useCallback(
    (day: DayRecord) => {
      if (isDayStarted || tasks.length > 0 || day.notes) setConfirming({ action: "reopen", day });
      else reopen(day);
    },
    [isDayStarted, tasks.length, reopen]
  );
  const requestDelete = useCallback((day: DayRecord) => setConfirming({ action: "delete", day }), []);
  const handleConfirm = () => {
    if (!confirming) return;
    const { action, day } = confirming;
    setConfirming(null);
    if (action === "reopen") {
      reopen(day);
      return;
    }
    isRemovingRef.current = true;
    deleteArchivedDay(day.id);
    confirmDelete(day, restoreDeletedArchivedDay, {
      title: "Day deleted",
      description: `${formatDayShort(day.startTime)} was removed.`,
    });
  };

  // Deleting or reopening a day takes its focused button away, so move to the list.
  useEffect(() => {
    if (!isRemovingRef.current) return;
    isRemovingRef.current = false;
    const timer = setTimeout(() => {
      if (document.activeElement === document.body) daysRef.current?.focus();
    });
    return () => clearTimeout(timer);
  }, [archivedDays]);

  const isEmpty = archivedDays.length === 0;
  const isFiltered = Boolean(filters.project || filters.category);
  const dates =
    period === ALL_DATES ? "" : period === CUSTOM_DATES ? " in these dates" : ` in ${formatMonth(period)}`;
  const description = isEmpty
    ? undefined
    : `${isFiltered ? `${days.length} of ` : ""}${countDays(periodDays.length)}${dates}`;

  const pageActions = useMemo(
    () => (
      <Button onClick={openAdd}>
        <Plus aria-hidden="true" />
        <span>
          <span className="sr-only sm:not-sr-only">Add past</span>{" "}
          <span className="sm:hidden" aria-hidden="true">Past</span> day
        </span>
      </Button>
    ),
    [openAdd]
  );

  return (
    <PageLayout title="Archive" description={description} actions={pageActions}>
      <div data-slot="archive-page" className="mx-auto max-w-7xl px-4 pt-4 pb-6 md:p-6">
        {isEmpty ? (
          !loading && (
            <div data-slot="task-sheet">
              <div className="flex flex-col items-center gap-4 px-6 py-10 text-center">
                {archiveSince ? (
                  <OlderDays className="flex-col">No archived days in the last 14 days.</OlderDays>
                ) : (
                  <>
                    <p>No archived days yet. When you end a day and post it, it shows up here.</p>
                    <Button asChild>
                      <Link to="/">Go to the Dashboard</Link>
                    </Button>
                  </>
                )}
              </div>
            </div>
          )
        ) : (
          <>
            <ArchiveControls
              months={months}
              period={period}
              onPeriodChange={showPeriod}
              range={range}
              onRangeChange={setRange}
              filters={filters}
              onFiltersChange={setFilters}
              projects={projects}
              categories={categories}
              shownCount={days.length}
              totalCount={periodDays.length}
            />

            <OlderDays className="mb-5">Showing the last 14 days.</OlderDays>

            <dl data-slot="archive-figures" aria-label="Totals">
              <div>
                <dt>Total</dt>
                <dd>{formatDuration(sum(days, "totalMs"))}</dd>
              </div>
              <div>
                <dt>Billable</dt>
                <dd>{formatDuration(sum(days, "billableMs"))}</dd>
              </div>
              <div>
                <dt>Not billable</dt>
                <dd>{formatDuration(sum(days, "nonBillableMs"))}</dd>
              </div>
              <div>
                <dt>Revenue</dt>
                <dd>{formatMoney(sum(days, "revenue"))}</dd>
              </div>
            </dl>

            <p role="status" className={savedElsewhere ? "mb-4 font-medium" : "sr-only"}>
              {saved &&
                `${saved.name} saved ${formatClock(saved.at)}.${savedElsewhere ? " It's outside the days shown here." : ""}`}
            </p>

            <div ref={daysRef} tabIndex={-1} role="group" aria-label="Archived days" data-slot="task-sheet">
              {days.length === 0 && (
                <div className="flex flex-col items-center gap-4 px-6 py-10 text-center">
                  <p>{isFiltered ? "No days match these filters." : "No archived days in these dates."}</p>
                  <Button
                    variant="outline"
                    onClick={() => {
                      setFilters(NO_FILTERS);
                      showPeriod(ALL_DATES);
                      daysRef.current?.focus();
                    }}
                  >
                    Show all days
                  </Button>
                </div>
              )}
              {weeks.map((week) => (
                <section key={week.key} aria-labelledby={`archive-week-${week.key}`} data-slot="archive-week">
                  <div data-slot="archive-week-title">
                    <h2 id={`archive-week-${week.key}`}>{week.label}</h2>
                    <p>
                      <span className="sr-only">Total: </span>
                      {formatDuration(sum(week.days, "totalMs"))}
                    </p>
                  </div>
                  <ul>
                    {week.days.map((day) => (
                      <ArchiveDay
                        key={day.id}
                        day={day}
                        isOpen={isOpen(day.id)}
                        savedAt={saved?.dayId === day.id ? saved.at : undefined}
                        hours={hours}
                        projectMap={projectMap}
                        categoryMap={categoryMap}
                        onToggle={toggleDay}
                        onEdit={openEditor}
                        onReopen={requestReopen}
                        onDelete={requestDelete}
                      />
                    ))}
                  </ul>
                </section>
              ))}
            </div>
          </>
        )}
      </div>

      <BackdatedEntryDialog isOpen={isAdding} onClose={closeAdd} />

      {editing && (
        <ArchiveEditor
          day={editing.day}
          taskId={editing.taskId}
          onClose={() => setEditing(null)}
          onSaved={handleSaved}
        />
      )}

      {confirming && (
        <AlertDialog open onOpenChange={(open) => !open && setConfirming(null)}>
          <AlertDialogContent>
            <ReturnFocus />
            <AlertDialogHeader>
              <AlertDialogTitle>
                {confirming.action === "delete" ? "Delete" : "Reopen"} {formatDayShort(confirming.day.startTime)}?
              </AlertDialogTitle>
              <AlertDialogDescription>
                {confirming.action === "delete"
                  ? `This removes ${countTasks(confirming.day.tasks.length)} and ${formatDuration(getDayStats(confirming.day, projectMap, categoryMap).totalMs)} of tracked time. You can undo it for a few seconds.`
                  : [
                    "The day moves back to the Dashboard so you can keep tracking.",
                    isDayStarted
                      ? "It replaces the day you have open now, and that day's tasks are lost."
                      : tasks.length > 0 && "It replaces the day you ended but haven't posted, and that day's tasks are lost.",
                    confirming.day.notes && "Its notes don't come along.",
                  ]
                    .filter(Boolean)
                    .join(" ")}
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <AlertDialogAction
                onClick={handleConfirm}
                className={
                  confirming.action === "delete"
                    ? "bg-destructive text-destructive-foreground hover:bg-destructive/90"
                    : undefined
                }
              >
                {confirming.action === "delete" ? "Delete day" : "Reopen day"}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      )}
    </PageLayout>
  );
};

export default Archive;
