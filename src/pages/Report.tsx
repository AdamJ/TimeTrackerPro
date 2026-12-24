// src/pages/Report.tsx

import { useState, useEffect, useMemo } from 'react';
import { Link } from "react-router-dom";
import {
  ChevronLeftIcon,
  ChevronRightIcon,
  CalendarIcon,
  MixerHorizontalIcon,
  ReloadIcon,
  InfoCircledIcon,
  Cross2Icon,
} from '@radix-ui/react-icons';
import { CalendarCheck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  Popover,
  PopoverContent,
  PopoverTrigger
} from '@/components/ui/popover';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Separator } from '@/components/ui/separator';
import { Textarea } from "@/components/ui/textarea";
import { ResponsiveSelect } from "@/components/ui/responsive-select";
import {
  dayRecordsToArchivedDays,
  groupByCalendarWeek,
  groupByDateRange,
  getMostRecentCompleteWeek,
  filterWeekByProject,
  resolveReportClient,
  serializeWeekForPrompt,
  weekKey,
  WeekGroup,
  ReportTone,
  TONE_INSTRUCTIONS,
  getToneSystemPrompt,
  REPORT_CONTEXTS,
  REPORT_NOTES_MAX_LENGTH,
  DEFAULT_REPORT_CONTEXT,
  ReportContextId,
  isReportContextId,
  getReportContextHelp,
  getWeekInitiatives
} from '@/utils/reportUtils';
import { formatDuration } from "@/utils/timeUtil";
import { getReportProfile, getReportAuthorLine } from "@/lib/reportProfile";
import { useReportSummary } from '@/hooks/useReportSummary';
import { useReportStorage, SavedSummary } from '@/hooks/useReportStorage';
import { useTimeTracking } from '@/hooks/useTimeTracking';
import { useAuth } from '@/hooks/useAuth';
import { PageLayout } from "@/components/PageLayout";
import SummaryOutput from '@/components/SummaryOutput';
import { ReportPrintMeta } from '@/components/ReportPrintDocument';

// ---------------------------------------------------------------------------
// Week Preview
// ---------------------------------------------------------------------------

function WeekPreview({ week }: { week: WeekGroup }) {
  const EXCLUDED = new Set(['break-time', 'break', 'lunch', 'personal']);

  const workDays = week.days
    .map(day => ({
      ...day,
      workTasks: day.tasks.filter(
        t => !EXCLUDED.has(t.category?.toLowerCase() ?? '')
      )
    }))
    .filter(d => d.workTasks.length > 0);

  if (workDays.length === 0) {
    return (
      <div className="rounded-lg border border-dashed bg-muted/30 px-4 py-6 text-center">
        <p className="text-sm text-foreground">
        </p>
      </div>
    );
  }

  return (
    <div className="rounded-lg border bg-card overflow-hidden">
      <div className="flex items-center justify-between px-4 py-3 border-b bg-muted/30">
        <span className="text-xs font-medium uppercase tracking-wide text-foreground">
        </span>
        <span className="text-xs font-medium tabular-nums">
          {formatDuration(week.totalDuration)} total
        </span>
      </div>
      <div className="divide-y">
        {workDays.map(day => {
          const dayDuration = day.workTasks.reduce(
            (s, t) => s + t.duration,
            0
          );
          const dayProjects = [
            ...new Set(day.workTasks.map(t => t.project).filter(Boolean))
          ] as string[];

          return (
            <div key={day.id} className="px-4 py-3">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium">{day.date}</span>
                <span className="text-sm tabular-nums text-muted-foreground">
                  {formatDuration(dayDuration)}
                </span>
              </div>
              {dayProjects.length > 0 && (
                <div className="flex flex-wrap gap-1 mt-1.5">
                  {dayProjects.map(p => (
                    <Badge
                      key={p}
                      variant="secondary"
                      className="text-xs font-normal px-1.5 py-0"
                    >
                      {p}
                    </Badge>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Tone Selector
// ---------------------------------------------------------------------------

const TONE_LABELS: Record<ReportTone, string> = {
  standup: 'Team update or async standup',
  client: 'Client or stakeholder facing',
  retrospective: 'Personal weekly reflection',
  report: "Structured report with sections"
};

const TONE_ORDER: ReportTone[] = ["standup", "client", "retrospective", "report"];

// Printed title per tone: the report type shown in the print document's
// standard header, paired with the client the report is for.
const TONE_PRINT_TITLES: Record<ReportTone, string> = {
  standup: "Weekly Team Update",
  client: "Weekly Client Update",
  retrospective: "Weekly Retrospective",
  report: "Weekly Report"
};

function toneName(tone: ReportTone): string {
  return tone === "report" ? "Full report" : tone;
}

function ToneSelector({
  value,
  onChange,
  context
}: {
  value: ReportTone;
  onChange: (v: ReportTone) => void;
  context: ReportContextId;
}) {
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <Label className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
          Tone
        </Label>
        <Popover>
          <PopoverTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              className="h-5 w-5 text-muted-foreground hover:text-foreground"
              aria-label="View full system prompt for this tone"
            >
              <InfoCircledIcon className="h-3.5 w-3.5" />
            </Button>
          </PopoverTrigger>
          <PopoverContent className="w-96 space-y-3" align="end">
            <div>
              <p className="text-sm font-medium capitalize">{toneName(value)} prompt</p>
              <p className="text-xs text-muted-foreground mt-0.5">{TONE_LABELS[value]}</p>
            </div>
            <pre className="text-[11px] leading-relaxed whitespace-pre-wrap bg-muted/30 rounded-md p-3 max-h-[280px] overflow-y-auto font-mono">
              {getToneSystemPrompt(value, context)}
            </pre>
          </PopoverContent>
        </Popover>
      </div>
      <Tabs value={value} onValueChange={v => onChange(v as ReportTone)}>
        <TabsList className="w-full h-auto p-1 grid grid-cols-2 lg:grid-cols-4">
          {TONE_ORDER.map(
            tone => (
              <TabsTrigger
                key={tone}
                value={tone}
                className="py-2 h-auto text-xs capitalize data-[state=active]:shadow-xs"
              >
                {toneName(tone)}
              </TabsTrigger>
            )
          )}
        </TabsList>
      </Tabs>
      <p className="text-xs text-muted-foreground">{TONE_INSTRUCTIONS[value]}</p>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Full Report options
// ---------------------------------------------------------------------------

function FullReportOptions({
  context,
  onContextChange,
  notes,
  onNotesChange,
  authorLine,
  hasAuthorName
}: {
  context: ReportContextId;
  onContextChange: (v: ReportContextId) => void;
  notes: string;
  onNotesChange: (v: string) => void;
  authorLine: string;
  hasAuthorName: boolean;
}) {
  return (
    <div className="space-y-4 rounded-lg border bg-muted/20 p-4">
      <div className="space-y-2">
        <Label
          htmlFor="report-context"
          className="text-xs font-medium uppercase tracking-wide text-muted-foreground"
        >
          Report context
        </Label>
        <ResponsiveSelect
          id="report-context"
          value={context}
          onValueChange={v => {
            if (isReportContextId(v)) onContextChange(v);
          }}
          options={REPORT_CONTEXTS.map(c => ({ value: c.id, label: c.label }))}
          aria-describedby="report-context-help"
        />
        <p id="report-context-help" className="text-xs text-muted-foreground">
          {getReportContextHelp(context)} Set a default for each project in its project settings.
        </p>
      </div>
      <div className="space-y-2">
        <Label
          htmlFor="report-notes"
          className="text-xs font-medium uppercase tracking-wide text-muted-foreground"
        >
          Notes for this week (optional)
        </Label>
        <Textarea
          id="report-notes"
          value={notes}
          onChange={e => onNotesChange(e.target.value)}
          maxLength={REPORT_NOTES_MAX_LENGTH}
          rows={4}
          placeholder="Challenges, decisions, and what is coming up next."
          aria-describedby="report-notes-hint"
          className="text-sm"
        />
        <p id="report-notes-hint" className="text-xs text-muted-foreground">
          Time entries rarely capture blockers or plans. Notes fill in the Challenges and Up next sections.
        </p>
      </div>
      <p className="text-xs text-muted-foreground">
        Author: <span className="text-foreground">{authorLine || "Not set"}</span>
        {!hasAuthorName && (
          <>
            {" · "}
            <Link to="/settings" className="underline underline-offset-2 hover:text-foreground">
              Add your name and title
            </Link>
          </>
        )}
      </p>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Date Range Popover
// ---------------------------------------------------------------------------

function DateRangePopover({
  onApply
}: {
  onApply: (from: Date, to: Date) => void;
}) {
  const [open, setOpen] = useState(false);
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const isValid = from && to && new Date(from) <= new Date(to);

  function handleApply() {
    if (!isValid) return;
    onApply(new Date(from), new Date(to));
    setOpen(false);
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="ghost"
          size="sm"
          className="gap-1.5 text-muted-foreground hover:text-foreground"
        >
          <MixerHorizontalIcon className="h-3.5 w-3.5" />
          Custom range
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-72 space-y-4" align="end">
        <div>
          <p className="text-sm font-medium">Custom date range</p>
          <p className="text-xs text-muted-foreground mt-0.5">
            Generate a summary across any date range with archived data.
          </p>
        </div>
        <div className="space-y-3">
          <div className="space-y-1.5">
            <Label htmlFor="range-from" className="text-xs">From</Label>
            <Input
              id="range-from"
              type="date"
              value={from}
              onChange={e => setFrom(e.target.value)}
              className="text-sm"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="range-to" className="text-xs">To</Label>
            <Input
              id="range-to"
              type="date"
              value={to}
              onChange={e => setTo(e.target.value)}
              className="text-sm"
            />
          </div>
        </div>
        <Button
          size="sm"
          className="w-full"
          disabled={!isValid}
          onClick={handleApply}
        >
          Apply range
        </Button>
      </PopoverContent>
    </Popover>
  );
}

// ---------------------------------------------------------------------------
// Right panel states
// ---------------------------------------------------------------------------

function GeneratingState({ weekLabel }: { weekLabel: string }) {
  return (
    <div className="rounded-lg border bg-card overflow-hidden animate-slideUpAndFade">
      <div className="px-4 py-3 border-b bg-muted/30 flex items-center justify-between">
        <span className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
          Generating summary
        </span>
        <ReloadIcon className="h-3.5 w-3.5 animate-spin text-muted-foreground" />
      </div>
      <div className="px-4 py-5 space-y-3">
        <p className="text-sm text-muted-foreground">
          Summarizing{' '}
          <span className="text-foreground font-medium">{weekLabel}</span>…
        </p>
        <div className="space-y-2">
          <div className="h-2.5 bg-muted rounded-full w-full animate-pulse" />
          <div className="h-2.5 bg-muted rounded-full w-5/6 animate-pulse [animation-delay:150ms]" />
          <div className="h-2.5 bg-muted rounded-full w-4/5 animate-pulse [animation-delay:300ms]" />
          <div className="h-2.5 bg-muted rounded-full w-3/4 animate-pulse [animation-delay:450ms]" />
        </div>
      </div>
    </div>
  );
}

function ErrorState({
  message,
  onRetry
}: {
  message: string;
  onRetry: () => void;
}) {
  return (
    <div className="rounded-lg border border-destructive/30 bg-destructive/5 overflow-hidden animate-slideUpAndFade">
      <div className="px-4 py-3 border-b border-destructive/20">
        <p className="text-sm font-medium text-destructive">
          Generation failed
        </p>
      </div>
      <div className="px-4 py-3 space-y-3">
        <p className="text-sm text-muted-foreground">{message}</p>
        <Button
          variant="outline"
          size="sm"
          onClick={onRetry}
          className="gap-1.5"
        >
          <ReloadIcon className="h-3.5 w-3.5" />
          Try again
        </Button>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Saved summary banner
// ---------------------------------------------------------------------------

function SavedSummaryBanner({
  tone,
  saved,
  onLoad,
  onDismiss,
}: {
  tone: ReportTone;
  saved: SavedSummary;
  onLoad: () => void;
  onDismiss: () => void;
}) {
  const date = new Date(saved.generatedAt).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
  const toneLabel = tone === "report" ? "Full report" : tone.charAt(0).toUpperCase() + tone.slice(1);

  return (
    <div className="rounded-lg border bg-muted/30 px-4 py-3 flex items-center justify-between gap-3 animate-slideDownAndFade">
      <div className="space-y-0.5">
        <p className="text-sm font-medium">You have a saved summary for this week</p>
        <p className="text-xs text-foreground">
        </p>
      </div>
      <div className="flex items-center gap-1.5 shrink-0">
        <Button
          size="sm"
          variant="outline"
          onClick={onLoad}
          className="text-xs h-7 px-2.5"
        >
          Load summary
        </Button>
        <Button
          size="icon"
          variant="ghost"
          onClick={onDismiss}
          className="h-7 w-7"
          aria-label="Dismiss saved summary"
        >
          <Cross2Icon className="h-3.5 w-3.5" />
        </Button>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Main Page
// ---------------------------------------------------------------------------

const ALL_PROJECTS_VALUE = "all-projects";

export default function Report() {
  const { archivedDays: rawArchivedDays, todoItems, projects, plannedTasks, initiatives } = useTimeTracking();
  const archivedDays = useMemo(
    () => dayRecordsToArchivedDays(rawArchivedDays),
    [rawArchivedDays]
  );
  const calendarWeeks = useMemo(
    () => groupByCalendarWeek(archivedDays),
    [archivedDays]
  );

  const [selectedWeek, setSelectedWeek] = useState<WeekGroup | null>(null);
  const [isCustomRange, setIsCustomRange] = useState(false);
  const [calendarIndex, setCalendarIndex] = useState(0);
  const [tone, setTone] = useState<ReportTone>('standup');
  const [selectedProject, setSelectedProject] = useState<string>('');

  const filteredWeek = useMemo(
    () => selectedWeek ? filterWeekByProject(selectedWeek, selectedProject) : null,
    [selectedWeek, selectedProject]
  );

  const { summary, state, error, generate, load, updateSummary, reset } =
    useReportSummary();
  const { isAuthenticated, user } = useAuth();
  const reportProfile = useMemo(() => getReportProfile(user), [user]);
  const authorLine = getReportAuthorLine(user);

  // Standard header for the print document: report type title, the client it
  // is for, the reporting period, and the author with their role.
  const printMeta = useMemo<ReportPrintMeta>(() => ({
    title: TONE_PRINT_TITLES[tone],
    client: filteredWeek
      ? resolveReportClient(selectedProject, projects, filteredWeek) || undefined
      : undefined,
    project: selectedProject || undefined,
    period: filteredWeek?.label ?? "",
    author: reportProfile.authorName.trim() || user?.email || "",
    role: reportProfile.authorTitle.trim() || undefined
  }), [tone, filteredWeek, selectedProject, projects, reportProfile, user]);

  // Full Report context: defaults to the selected project's saved context,
  // and can be changed per report without touching the saved default.
  const projectDefaultContext = useMemo<ReportContextId>(() => {
    if (!selectedProject) return DEFAULT_REPORT_CONTEXT;
    const project = projects.find(p => p.name === selectedProject);
    return (project && reportProfile.projectContexts[project.id]) || DEFAULT_REPORT_CONTEXT;
  }, [selectedProject, projects, reportProfile]);
  const [reportContext, setReportContext] = useState<ReportContextId>(projectDefaultContext);
  useEffect(() => {
    setReportContext(projectDefaultContext);
  }, [projectDefaultContext]);

  // Derive the localStorage key for the current week+tone+project.
  // Empty string when no week is selected yet; useReportStorage will return null
  // for this key and save() is gated behind the generate button (requires selectedWeek).
  // Including the project keeps project-filtered summaries separate from full-week summaries.
  const currentWeekKey = selectedWeek
    ? `${weekKey(selectedWeek.weekStart)}${selectedProject ? `_${selectedProject}` : ""}`
    : "";
  const {
    saved: savedSummary,
    save: saveSummary,
    clear: clearSavedSummary,
  } = useReportStorage(currentWeekKey, tone);

  // Full Report notes, kept on this device per week (+ project). The
  // ttp_report_ prefix means sign-out's "Remove from this device" clears them.
  const notesKey = currentWeekKey ? `ttp_report_notes_${currentWeekKey}` : "";
  const [reportNotes, setReportNotes] = useState("");
  useEffect(() => {
    setReportNotes(notesKey ? localStorage.getItem(notesKey) ?? "" : "");
  }, [notesKey]);
  function handleNotesChange(value: string) {
    setReportNotes(value);
    if (!notesKey) return;
    try {
      if (value.trim()) {
        localStorage.setItem(notesKey, value);
      } else {
        localStorage.removeItem(notesKey);
      }
    } catch {
      // localStorage quota exceeded: notes still work for this session
    }
  }

  // Auto-save whenever generation succeeds or the user edits the summary
  useEffect(() => {
    if (state !== "success" || !summary || !filteredWeek) return;
    // Debounce saves to avoid write-on-every-keystroke (important for iOS WebView)
    const timer = setTimeout(() => {
      saveSummary(summary, filteredWeek.label);
    }, 300);
    return () => clearTimeout(timer);
  }, [state, summary, filteredWeek, saveSummary]);

  useEffect(() => {
    const initial = getMostRecentCompleteWeek(calendarWeeks);
    if (initial) setSelectedWeek(initial);
  }, [calendarWeeks]);

  function handlePrevWeek() {
    const next = calendarIndex + 1;
    if (next < calendarWeeks.length) {
      setCalendarIndex(next);
      setSelectedWeek(calendarWeeks[next]);
      setSelectedProject('');
      setIsCustomRange(false);
      reset();
    }
  }

  function handleNextWeek() {
    const next = calendarIndex - 1;
    if (next >= 0) {
      setCalendarIndex(next);
      setSelectedWeek(calendarWeeks[next]);
      setSelectedProject('');
      setIsCustomRange(false);
      reset();
    }
  }

  function handleCustomRange(from: Date, to: Date) {
    const group = groupByDateRange(archivedDays, from, to);
    setSelectedWeek(group);
    setSelectedProject('');
    setIsCustomRange(true);
    reset();
  }

  function handleToneChange(v: ReportTone) {
    setTone(v);
    reset();
  }

  function handleProjectChange(v: string) {
    setSelectedProject(v);
    reset();
  }

  function handleGenerate() {
    if (!filteredWeek) return;
    generate(
      filteredWeek,
      tone,
      todoItems,
      tone === "report"
        ? {
          context: reportContext,
          notes: reportNotes,
          meta: { project: selectedProject, weekLabel: filteredWeek.label, author: authorLine },
          initiatives: getWeekInitiatives(filteredWeek, plannedTasks, initiatives, projects)
        }
        : undefined
    );
  }

  function handleSummaryUpdate(v: string) {
    updateSummary(v);
    // The auto-save useEffect watches [state, summary] and fires on every
    // summary change (including keystrokes) when state === "success"
  }

  function handleLoadSaved() {
    if (savedSummary) {
      load(savedSummary.text);
    }
  }

  const canGoPrev = !isCustomRange && calendarIndex < calendarWeeks.length - 1;
  const canGoNext = !isCustomRange && calendarIndex > 0;
  const hasNoData = filteredWeek?.days.length === 0;

  // Empty state — no archived data at all
  if (archivedDays.length === 0) {
    return (
      <PageLayout>
        <div className="flex flex-col items-center justify-center min-h-[60vh] gap-4 text-center px-6">
          <div className="rounded-full bg-muted p-4">
            <CalendarCheck className="h-6 w-6 text-muted-foreground" />
          </div>
          <div className="space-y-1">
            <h2 className="text-base font-semibold">No archived days yet</h2>
            <p className="text-sm text-muted-foreground max-w-xs">
              Archive at least one completed day in Timetraked to generate
              your first weekly summary.
            </p>
          </div>
        </div>
      </PageLayout>
    );
  }

  return (
    <PageLayout
      title="Weekly report"
      icon={<CalendarCheck className="w-6 h-6 shrink-0" />}
      description="Generate an AI-written summary of your work week."
    >
      <div className="max-w-6xl mx-auto px-4 md:px-6 pb-12 print:p-2">
        <Separator className="mb-6" />

        {/* Two-column layout */}
        <div className="grid grid-cols-1 md:grid-cols-[2fr_3fr] gap-8 items-start">

          {/* ── Left column: controls ── */}
          <div className="space-y-6">

            {/* Week navigation */}
            <div className="space-y-2">
              <Label className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                Week
              </Label>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-0.5">
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8"
                    onClick={handlePrevWeek}
                    disabled={!canGoPrev}
                    aria-label="Previous week"
                  >
                    <ChevronLeftIcon className="h-4 w-4" />
                  </Button>
                  <div className="flex items-center gap-1.5 px-1">
                    {isCustomRange && (
                      <CalendarIcon className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                    )}
                    <span className="text-sm font-medium min-w-[148px] text-center">
                      {selectedWeek?.label ?? '—'}
                    </span>
                  </div>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8"
                    onClick={handleNextWeek}
                    disabled={!canGoNext}
                    aria-label="Next week"
                  >
                    <ChevronRightIcon className="h-4 w-4" />
                  </Button>
                </div>
                <DateRangePopover onApply={handleCustomRange} />
              </div>

              {isCustomRange && (
                <div className="animate-slideDownAndFade">
                  <button
                    className="text-xs text-muted-foreground underline underline-offset-2 hover:text-foreground transition-colors"
                    onClick={() => {
                      setIsCustomRange(false);
                      setSelectedWeek(calendarWeeks[calendarIndex]);
                      setSelectedProject('');
                      reset();
                    }}
                  >
                    Back to calendar weeks
                  </button>
                </div>
              )}
            </div>

            {/* Project filter */}
            {selectedWeek && selectedWeek.projects.length > 0 && (
              <div className="space-y-2">
                <Label className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                  Project
                </Label>
                <Select
                  value={selectedProject || ALL_PROJECTS_VALUE}
                  onValueChange={v =>
                    handleProjectChange(v === ALL_PROJECTS_VALUE ? '' : v)
                  }
                >
                  <SelectTrigger className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={ALL_PROJECTS_VALUE}>All projects</SelectItem>
                    {selectedWeek.projects.map(p => (
                      <SelectItem key={p} value={p}>
                        {p}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}

            {/* Week preview */}
            {filteredWeek && <WeekPreview week={filteredWeek} />}

            {/* Tone selector */}
            {filteredWeek && !hasNoData && (
              <ToneSelector value={tone} onChange={handleToneChange} context={reportContext} />
            )}

            {/* Full Report options */}
            {filteredWeek && !hasNoData && tone === "report" && (
              <FullReportOptions
                context={reportContext}
                onContextChange={setReportContext}
                notes={reportNotes}
                onNotesChange={handleNotesChange}
                authorLine={authorLine}
                hasAuthorName={!!reportProfile.authorName.trim()}
              />
            )}

            {/* Generate button */}
            {filteredWeek && !hasNoData && state !== 'loading' && (
              <>
                <Button
                  className="w-full"
                  onClick={handleGenerate}
                  disabled={!isAuthenticated}
                  aria-describedby={!isAuthenticated ? "ai-summary-signin-hint" : undefined}
                >
                  {tone === "report"
                    ? state === "success" ? "Regenerate report" : "Generate report"
                    : state === 'success'
                      ? 'Regenerate summary'
                      : 'Generate summary'}
                </Button>
                {!isAuthenticated && (
                  <p id="ai-summary-signin-hint" className="text-sm text-muted-foreground">
                    Sign in to generate AI summaries. Saved summaries stay available.
                  </p>
                )}
              </>
            )}

            {/* Dev-only prompt preview */}
            {import.meta.env.DEV && filteredWeek && (
              <details className="text-xs text-muted-foreground border rounded-md overflow-hidden">
                <summary className="cursor-pointer select-none px-3 py-2 bg-muted/30 hover:bg-muted/50 transition-colors">
                  Prompt preview (dev only)
                </summary>
                <pre className="px-3 py-3 whitespace-pre-wrap text-[11px] leading-relaxed overflow-x-auto bg-muted/10">
                  {serializeWeekForPrompt(filteredWeek)}
                </pre>
              </details>
            )}
          </div>

          {/* ── Right column: output ── */}
          <div className="space-y-4">
            {/* Saved summary banner — shown only in idle state so it doesn't overlap an
                active or loading summary. Changing tone calls reset() → idle, so the
                banner re-appears correctly for the new tone.
                Note: dismissing clears the saved entry for this week+tone. If the user
                subsequently generates a new summary, auto-save writes a new entry and the
                banner will re-appear on next visit — intentional, as it is a new summary. */}
            {state === 'idle' && savedSummary && (
              <SavedSummaryBanner
                tone={tone}
                saved={savedSummary}
                onLoad={handleLoadSaved}
                onDismiss={clearSavedSummary}
              />
            )}

            {state === 'idle' && (
              <div className="h-full flex flex-col items-center justify-center gap-3 text-center px-8 py-16 rounded-lg border border-dashed">
                <div className="rounded-full bg-muted p-3">
                  <CalendarCheck className="h-5 w-5 text-muted-foreground" />
                </div>
                <div className="space-y-1">
                  <p className="text-sm font-medium text-foreground">
                    Your summary will appear here
                  </p>
                  <p className="text-xs text-muted-foreground max-w-[200px]">
                    Select a week and tone, then generate to see your AI-written summary.
                  </p>
                </div>
              </div>
            )}

            {state === 'loading' && filteredWeek && (
              <GeneratingState weekLabel={filteredWeek.label} />
            )}

            {state === 'error' && error && (
              <ErrorState message={error} onRetry={handleGenerate} />
            )}

            {state === 'success' && summary && filteredWeek && (
              <SummaryOutput
                summary={summary}
                weekLabel={filteredWeek.label}
                onUpdate={handleSummaryUpdate}
                onRegenerate={handleGenerate}
                defaultMode={tone === "report" ? "preview" : "edit"}
                printMeta={printMeta}
              />
            )}
          </div>

        </div>
      </div>
    </PageLayout>
  );
}
