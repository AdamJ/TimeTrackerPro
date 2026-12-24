import React, { useEffect, useId, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Check, ChevronDown, Pencil, Plus, RotateCcw, Undo2, User } from "lucide-react";
import { AuthDialog } from "@/components/AuthDialog";
import type { ReportPrintMeta } from "@/components/ReportPrintDocument";
import { ReportNotice } from "@/components/report/ReportNotice";
import { WrittenReport } from "@/components/report/WrittenReport";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { ResponsiveSelect } from "@/components/ui/responsive-select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { useIsMobile } from "@/hooks/use-mobile";
import { useAuth } from "@/hooks/useAuth";
import {
  getOpeningReport,
  getReportId,
  type ReportStorage,
  type SavedReport,
  useReportNotes,
  type WrittenKind,
} from "@/hooks/useReportStorage";
import type { UseReportSummaryReturn } from "@/hooks/useReportSummary";
import { useTimeTracking } from "@/hooks/useTimeTracking";
import { useUndoableDelete } from "@/hooks/useUndoableDelete";
import { getReportAuthorLine, getReportProfile } from "@/lib/reportProfile";
import {
  DEFAULT_REPORT_CONTEXT,
  filterWeekByProject,
  getToneSystemPrompt,
  getWeekInitiatives,
  isReportContextId,
  REPORT_CONTEXTS,
  REPORT_NOTES_MAX_LENGTH,
  type ReportContextId,
  type ReportTone,
  resolveReportClient,
  serializeWeekForPrompt,
  type WeekGroup,
} from "@/utils/reportUtils";
import {
  formatWeekName,
  getProjectWork,
  getReportKey,
  getReportKind,
  getWorkTasks,
  hasLeftOutTime,
  REPORT_KINDS,
} from "@/utils/reportWeeks";
import { cn } from "@/lib/util";
import { formatDuration } from "@/utils/timeUtil";

const ALL_PROJECTS = "all-projects";

interface WeekReportsProps {
  week: WeekGroup;
  /** The report shown when this week was last open. */
  shown?: WrittenKind;
  /** The report shown last in any week. */
  lastShown: WrittenKind;
  onShow: (report: WrittenKind) => void;
  reports: ReportStorage;
  writer: UseReportSummaryReturn;
  onAddPastDay: () => void;
}

/** The version a new one replaced, or the new one after going back. Kept until the week changes. */
interface OtherVersion {
  report: SavedReport;
  isNewer: boolean;
}

/** Everything under the week's cover: the kinds, the report or what goes in it, and the options. Mount it anew for each week. */
export const WeekReports: React.FC<WeekReportsProps> = ({
  week,
  shown,
  lastShown,
  onShow,
  reports,
  writer,
  onAddPastDay,
}) => {
  const { todoItems, projects, plannedTasks, initiatives } = useTimeTracking();
  const { user, isAuthenticated, loading: isAuthLoading } = useAuth();
  const { confirmDelete } = useUndoableDelete<SavedReport>();
  const isMobile = useIsMobile();
  const optionsId = useId();

  const [otherVersions, setOtherVersions] = useState<Record<string, OtherVersion | undefined>>({});
  // Remounts the report when its text is replaced from outside it.
  const [version, setVersion] = useState(0);
  const [message, setMessage] = useState("");
  const [showOptions, setShowOptions] = useState(false);
  const [isSigningIn, setIsSigningIn] = useState(false);

  const weekProjects = useMemo(
    () => [...new Set(getWorkTasks(week).flatMap((task) => task.project || []))],
    [week]
  );
  const [{ tone, project }, setReport] = useState(
    () => shown ?? getOpeningReport(getReportKey(week), lastShown, weekProjects)
  );
  const show = (next: WrittenKind) => {
    setReport(next);
    onShow(next);
    setMessage("");
  };

  const kind = getReportKind(tone);
  const kindName = kind.name.toLowerCase();
  const reportKey = getReportKey(week, project);
  const id = getReportId(reportKey, tone);
  const report = reports.get(id);
  const job = writer.jobs[id];
  const isWriting = job?.state === "writing";
  const otherVersion = otherVersions[id];

  const shownWeek = useMemo(() => filterWeekByProject(week, project), [week, project]);
  const work = useMemo(() => getProjectWork(shownWeek), [shownWeek]);

  const [notes, setNotes] = useReportNotes(reportKey);
  const profile = useMemo(() => getReportProfile(user), [user]);
  // The project's saved type of work, unless another was picked here.
  const [chosenContext, setChosenContext] = useState<ReportContextId | null>(null);
  const projectId = projects.find((p) => p.name === project)?.id;
  const context = chosenContext ?? profile.projectContexts[projectId ?? ""] ?? DEFAULT_REPORT_CONTEXT;

  const printMeta = useMemo<ReportPrintMeta>(
    () => ({
      title: kind.printTitle,
      client: resolveReportClient(project, projects, shownWeek) || undefined,
      project: project || undefined,
      period: shownWeek.label,
      author: profile.authorName.trim() || user?.email || "",
      role: profile.authorTitle.trim() || undefined,
    }),
    [kind, project, projects, shownWeek, profile, user]
  );

  // Writing, undoing, and deleting take the pressed button away. Moves the focus
  // to the report, unless it went somewhere else in the meantime.
  const panelRef = useRef<HTMLDivElement>(null);
  const movesFocusRef = useRef(false);
  useEffect(() => {
    if (!movesFocusRef.current) return;
    movesFocusRef.current = false;
    if (!document.activeElement || document.activeElement === document.body) panelRef.current?.focus({ preventScroll: true });
  });
  const announce = (text: string) => {
    movesFocusRef.current = true;
    setMessage(text);
  };

  const handleWrite = async () => {
    setShowOptions(false);
    announce(`Writing your ${kindName}. This can take a few seconds.`);
    const text = await writer.write(id, {
      week: shownWeek,
      tone,
      todos: todoItems,
      notes,
      fullReport:
        tone === "report"
          ? {
            context,
            meta: { project, weekLabel: shownWeek.label, author: getReportAuthorLine(user) },
            initiatives: getWeekInitiatives(shownWeek, plannedTasks, initiatives, projects),
          }
          : undefined,
    });
    if (text === null) {
      announce(`The ${kindName} wasn't written.`);
      return;
    }
    // Read now, so the last edits are in it.
    const replaced = reports.get(id);
    reports.put(id, { text, generatedAt: new Date().toISOString(), weekLabel: shownWeek.label });
    setOtherVersions((current) => ({ ...current, [id]: replaced ? { report: replaced, isNewer: false } : undefined }));
    setVersion((current) => current + 1);
    announce(`${kind.name} written.`);
  };

  const handleSwapVersion = () => {
    const current = reports.get(id);
    if (!otherVersion || !current) return;
    reports.put(id, otherVersion.report);
    setOtherVersions((versions) => ({ ...versions, [id]: { report: current, isNewer: !otherVersion.isNewer } }));
    setVersion((v) => v + 1);
    announce(otherVersion.isNewer ? "The new version is back." : "Your earlier version is back.");
  };

  const handleDelete = () => {
    const deleted = reports.get(id);
    if (!deleted) return;
    reports.remove(id);
    setOtherVersions((versions) => ({ ...versions, [id]: undefined }));
    announce(`${kind.name} deleted.`);
    confirmDelete(deleted, (item) => reports.put(id, item), {
      title: `${kind.name} deleted`,
      description: `${formatWeekName(week)}${project ? `, ${project}` : ""}`,
    });
  };

  const written = report && !isWriting;

  if (getWorkTasks(week).length === 0) {
    return (
      <ReportNotice
        title={`No tracked time ${week.weekEnd.getTime() - week.weekStart.getTime() < 86_400_000 ? "on" : "from"} ${formatWeekName(week)}`}
        action={
          <Button variant="outline" className="h-11 border" onClick={onAddPastDay}>
            <Plus aria-hidden="true" />
            Add past day
          </Button>
        }
      >
        Pick other dates, or add a day you’ve already worked.
      </ReportNotice>
    );
  }

  const projectSelect = weekProjects.length > 0 && (
    <ResponsiveSelect
      aria-label="Project"
      value={project || ALL_PROJECTS}
      onValueChange={(value) => {
        show({ tone, project: value === ALL_PROJECTS ? "" : value });
        setChosenContext(null);
      }}
      options={[
        { value: ALL_PROJECTS, label: "All projects" },
        ...weekProjects.map((name) => ({ value: name, label: name })),
      ]}
      className={cn(
        "h-11 w-auto max-w-56 gap-2 rounded-[12px] border-border bg-card px-3.5 font-medium",
        // Quiet beside "What goes in it" on a phone.
        isMobile && (written ? "w-full max-w-none" : "border-transparent px-0")
      )}
    />
  );

  const instructions = (
    <Popover>
      <PopoverTrigger asChild>
        <Button variant="ghost" className="h-11">
          What the AI is told
        </Button>
      </PopoverTrigger>
      <PopoverContent
        align="start"
        collisionPadding={16}
        aria-label={`Instructions for the ${kindName}`}
        className="block max-h-[min(24rem,var(--radix-popover-content-available-height))] w-104 max-w-[calc(100vw-2rem)] overflow-y-auto p-4 whitespace-pre-wrap"
        tabIndex={0}
      >
        {getToneSystemPrompt(tone, context)}
        {import.meta.env.DEV && `\n\n(Shown in development only)\n\n${serializeWeekForPrompt(shownWeek)}`}
      </PopoverContent>
    </Popover>
  );

  const signIn = (
    <Button variant="outline" className="h-11 border" onClick={() => setIsSigningIn(true)}>
      <User aria-hidden="true" />
      Sign in
    </Button>
  );
  const canWrite = isAuthenticated || isAuthLoading;

  const options = (
    <>
      <div>
        <Label htmlFor={`${optionsId}-notes`}>Notes for this week</Label>
        <Textarea
          id={`${optionsId}-notes`}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          maxLength={REPORT_NOTES_MAX_LENGTH}
          rows={isMobile ? 2 : 5}
          placeholder="Blockers, decisions, and what’s next"
          aria-describedby={isMobile ? undefined : `${optionsId}-notes-help`}
        />
        {!isMobile && <p id={`${optionsId}-notes-help`}>Time entries don’t show blockers or plans. Add them here.</p>}
      </div>
      {tone === "report" && (
        <>
          <div>
            <Label htmlFor={`${optionsId}-context`}>Type of work</Label>
            <ResponsiveSelect
              id={`${optionsId}-context`}
              value={context}
              onValueChange={(value) => isReportContextId(value) && setChosenContext(value)}
              options={REPORT_CONTEXTS.map((c) => ({ value: c.id, label: c.label }))}
              className="h-11 w-full"
            />
          </div>
          {isAuthenticated && (
            <p data-slot="report-author">
              Written by{" "}
              {profile.authorName.trim() ? (
                <>
                  <strong>{profile.authorName.trim()}</strong>
                  {profile.authorTitle.trim() && `, ${profile.authorTitle.trim()}`}
                </>
              ) : (
                <>
                  <strong>{user?.email}</strong>. <Link to="/settings">Add your name and title</Link>
                </>
              )}
            </p>
          )}
        </>
      )}
    </>
  );

  const writeAgain = canWrite ? (
    <div>
      <Button variant="outline" className="h-11 w-full border" onClick={handleWrite}>
        <RotateCcw aria-hidden="true" />
        Write again
      </Button>
      <p>Replaces this version. You can undo it.</p>
    </div>
  ) : (
    <div>
      <p>Sign in to write it again.</p>
      {signIn}
    </div>
  );

  const failure = job?.state === "failed" && (
    <ReportNotice
      tone="error"
      title={`The ${kindName} wasn’t written`}
      action={
        canWrite && (
          <Button variant="outline" className="h-11 border" onClick={handleWrite}>
            <RotateCcw aria-hidden="true" />
            Try again
          </Button>
        )
      }
    >
      {job.message} Your notes are kept.
    </ReportNotice>
  );

  return (
    <Tabs
      value={tone}
      onValueChange={(value) => show({ tone: value as ReportTone, project })}
      data-slot="week-reports"
    >
      <div data-slot="report-bar">
        <TabsList aria-label="Kind of report" data-slot="report-kinds" className="grid h-auto justify-normal rounded-[12px] border border-border bg-transparent p-0.5">
          {REPORT_KINDS.map(({ tone: value, name, shortName }) => (
            <TabsTrigger
              key={value}
              value={value}
              className="min-h-11 gap-(--kind-gap) rounded-[9px] px-(--kind-padding) font-semibold data-[state=active]:bg-foreground data-[state=active]:text-background data-[state=active]:shadow-none"
            >
              <span aria-hidden="true" data-part="full">{name}</span>
              <span aria-hidden="true" data-part="short">{shortName}</span>
              <span className="sr-only">{name}</span>
              {reports.get(getReportId(reportKey, value)) && (
                <>
                  <Check aria-hidden="true" className="size-4" />
                  <span className="sr-only">, written</span>
                </>
              )}
            </TabsTrigger>
          ))}
        </TabsList>
        {!isMobile && projectSelect}
      </div>

      <p role="status" className="sr-only">
        {message}
      </p>

      <TabsContent
        ref={panelRef}
        value={tone}
        tabIndex={-1}
        data-slot="report-panel"
        className="mt-0 focus-visible:ring-0 focus-visible:ring-offset-0"
      >
        {failure}
        {written && otherVersion && (
          <ReportNotice
            tone="dark"
            title={otherVersion.isNewer ? "Your earlier version is back" : "New version written"}
            action={
              <Button variant="outline" className="h-11 border" onClick={handleSwapVersion}>
                <Undo2 aria-hidden="true" />
                {otherVersion.isNewer ? "Use the new one" : "Undo"}
              </Button>
            }
          >
            {otherVersion.isNewer ? "The new one" : "Your earlier version"} is kept until you leave this week.
          </ReportNotice>
        )}

        <div data-slot="report-columns" data-written={written || undefined}>
          <div data-slot="report-main">
            {isWriting ? (
              <div data-slot="report-writing">
                <h2>Writing your {kindName}</h2>
                <p>This can take a few seconds.</p>
                <div aria-hidden="true" className="motion-safe:animate-pulse">
                  <span />
                  <span />
                  <span />
                </div>
              </div>
            ) : report ? (
              <WrittenReport
                key={`${id}-${version}`}
                report={report}
                name={kind.name}
                isStored={reports.isStored(id)}
                onChange={(text) => {
                  const saved = reports.get(id);
                  if (saved) reports.put(id, { ...saved, text, generatedAt: new Date().toISOString() });
                }}
                onDelete={handleDelete}
                printMeta={printMeta}
              />
            ) : (
              <>
                <h2>{kind.name}</h2>
                <p>{kind.description}</p>
                <div data-slot="report-goes-in">
                  <h3>What goes in it</h3>
                  {isMobile && projectSelect}
                </div>
                <ul data-slot="report-work">
                  {work.map(({ project: name, duration, titles }) => (
                    <li key={name}>
                      <span data-part="project">{name}</span>{" "}
                      <span data-part="time">{formatDuration(duration)}</span>{" "}
                      <span data-part="tasks">
                        {isMobile ? `${titles.length} ${titles.length === 1 ? "task" : "tasks"}` : titles.join(", ")}
                      </span>
                    </li>
                  ))}
                </ul>
                {hasLeftOutTime(shownWeek) && (
                  <p data-slot="report-left-out">Breaks and admin time are left out.</p>
                )}
              </>
            )}
          </div>

          {/* On a phone the options fold away once there is a report to read. */}
          {isMobile && written ? (
            <div data-slot="report-options" data-fold>
              <button
                type="button"
                data-slot="report-options-toggle"
                aria-expanded={showOptions}
                aria-controls={`${optionsId}-fold`}
                onClick={() => setShowOptions(!showOptions)}
              >
                Notes, project, and write again
                <ChevronDown aria-hidden="true" />
              </button>
              <div id={`${optionsId}-fold`} hidden={!showOptions}>
                {projectSelect}
                {options}
                {writeAgain}
              </div>
            </div>
          ) : (
            <div data-slot="report-options" role="group" aria-label="What else goes in">
              {options}
              {written && writeAgain}
              {written && instructions}
            </div>
          )}

          {!written && !isWriting && (
            <div data-slot="report-action">
              {canWrite ? (
                <>
                  <Button size="lg" className="text-base" onClick={handleWrite}>
                    <Pencil aria-hidden="true" />
                    Write {kindName}
                  </Button>
                  {instructions}
                </>
              ) : (
                <ReportNotice title="Sign in to write a report" action={signIn}>
                  Reports you already have on this device still open.
                </ReportNotice>
              )}
            </div>
          )}
        </div>
      </TabsContent>

      <AuthDialog isOpen={isSigningIn} onClose={() => setIsSigningIn(false)} />
    </Tabs>
  );
};
