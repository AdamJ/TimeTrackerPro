import React, { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Home, Plus } from "lucide-react";
import { BackdatedEntryDialog } from "@/components/BackdatedEntryDialog";
import { OlderDays } from "@/components/OlderDays";
import { PageLayout } from "@/components/PageLayout";
import { WeekCover } from "@/components/report/WeekCover";
import { WeekReports } from "@/components/report/WeekReports";
import { Button } from "@/components/ui/button";
import { adoptOldRangeReports, useReportStorage, type WrittenKind } from "@/hooks/useReportStorage";
import { useReportSummary } from "@/hooks/useReportSummary";
import { useTimeTracking } from "@/hooks/useTimeTracking";
import { toast } from "@/hooks/use-toast";
import { parseLocalDate, toLocalDateString } from "@/utils/initiativeUtils";
import {
  dayRecordsToArchivedDays,
  getMostRecentCompleteWeek,
  groupByCalendarWeek,
} from "@/utils/reportUtils";
import { getRangeWeek, getReportKey } from "@/utils/reportWeeks";

/** A week by its key, or custom dates as "YYYY-MM-DD". */
type Choice = { week: string } | { from: string; to: string };

const Report: React.FC = () => {
  const { archivedDays, archiveSince, loadFullArchive, loading } = useTimeTracking();
  const days = useMemo(() => dayRecordsToArchivedDays(archivedDays), [archivedDays]);
  // A week that starts before the loaded days would be missing some of its time.
  const weeks = useMemo(
    () => groupByCalendarWeek(days).filter((w) => !archiveSince || w.weekStart >= archiveSince),
    [days, archiveSince]
  );

  // Nothing chosen yet means the last finished week. A choice is kept as dates,
  // so it stays put when the archive changes.
  const [choice, setChoice] = useState<Choice | null>(null);
  // The report shown last in each week, and in any week, so going back finds it again.
  const [shown, setShown] = useState<{ last: WrittenKind; byWeek: Record<string, WrittenKind | undefined> }>({
    last: { tone: "standup", project: "" },
    byWeek: {},
  });
  const [barElement, setBarElement] = useState<HTMLElement | null>(null);
  const [isAdding, setIsAdding] = useState(false);
  const reports = useReportStorage();
  const writer = useReportSummary();

  const week = useMemo(() => {
    if (!choice) return getMostRecentCompleteWeek(weeks);
    if ("from" in choice) return getRangeWeek(days, choice.from, choice.to);
    return weeks.find((w) => getReportKey(w) === choice.week) ?? getMostRecentCompleteWeek(weeks);
  }, [choice, days, weeks]);

  const showDates = async (from: string, to: string) => {
    if (archiveSince && parseLocalDate(from) < archiveSince && !(await loadFullArchive())) {
      toast({
        title: "Couldn't load those dates",
        description: "Check your connection and try again.",
        variant: "destructive",
      });
      return;
    }
    const range = getRangeWeek(days, from, to);
    const key = getReportKey(range);
    if (key !== from) {
      // Reports for custom dates used to be a day early in the Americas.
      const dayBefore = (date: Date) => {
        const day = new Date(date);
        day.setDate(day.getDate() - 1);
        return toLocalDateString(day);
      };
      const early = getRangeWeek([], dayBefore(range.weekStart), dayBefore(range.weekEnd));
      adoptOldRangeReports(from, key, [range.label, early.label]);
    }
    setChoice({ from, to });
  };

  return (
    <PageLayout title="Weekly report">
      <div data-slot="report-page" className="mx-auto max-w-7xl px-4 pt-2 pb-6 md:px-6">
        {/* Filled by the week below. The cover has to stay mounted from week to week, so it can't be in there too. */}
        <div ref={setBarElement} data-slot="page-bar" />
        {week && days.length > 0 ? (
          <div data-slot="task-sheet">
            <WeekCover
              weeks={weeks}
              week={week}
              onSelectWeek={(w) => setChoice({ week: getReportKey(w) })}
              onSelectDates={showDates}
            />
            <WeekReports
              key={getReportKey(week)}
              week={week}
              shown={shown.byWeek[getReportKey(week)]}
              lastShown={shown.last}
              onShow={(report) =>
                setShown(({ byWeek }) => ({ last: report, byWeek: { ...byWeek, [getReportKey(week)]: report } }))
              }
              reports={reports}
              writer={writer}
              onAddPastDay={() => setIsAdding(true)}
              barElement={barElement}
            />
          </div>
        ) : archiveSince && !loading ? (
          <div data-slot="task-sheet">
            <OlderDays className="flex-col px-6 py-10 text-center">No tracked weeks in the last 14 days.</OlderDays>
          </div>
        ) : (
          !loading && (
            <div data-slot="task-sheet">
              <div data-slot="report-cover" data-empty>
                <h2>No tracked weeks yet</h2>
                <div aria-hidden="true">
                  {[0, 1, 2, 3, 4].map((stop) => (
                    <span key={stop} />
                  ))}
                </div>
              </div>
              <div data-slot="report-start">
                <p>
                  A report is written from the days in your Archive. End a day on the Dashboard, or add one you’ve already
                  worked, and it shows up here.
                </p>
                <div>
                  <Button asChild size="lg">
                    <Link to="/">
                      <Home aria-hidden="true" />
                      Go to Dashboard
                    </Link>
                  </Button>
                  <Button variant="outline" className="h-11 border" onClick={() => setIsAdding(true)}>
                    <Plus aria-hidden="true" />
                    Add past day
                  </Button>
                </div>
              </div>
            </div>
          )
        )}
        {week && days.length > 0 && (
          <OlderDays className="mt-5">Showing the last 14 days.</OlderDays>
        )}
      </div>
      <BackdatedEntryDialog isOpen={isAdding} onClose={() => setIsAdding(false)} />
    </PageLayout>
  );
};

export default Report;
