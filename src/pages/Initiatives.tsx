import React, { useCallback, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Plus } from "lucide-react";
import { PageLayout } from "@/components/PageLayout";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { InitiativeDetailDialog } from "@/components/InitiativeDetailDialog";
import { InitiativeDialog } from "@/components/InitiativeDialog";
import { InitiativeTimeline, type InitiativeRowSummary } from "@/components/InitiativeTimeline";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress as ProgressBar } from "@/components/ui/progress";
import { ResponsiveSelect, type ResponsiveSelectOption } from "@/components/ui/responsive-select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { Initiative } from "@/contexts/TimeTrackingContext";
import { useTimeTracking } from "@/hooks/useTimeTracking";
import { useInitiativeProgress } from "@/hooks/useInitiativeProgress";
import { formatDuration } from "@/utils/reportUtils";
import { INITIATIVE_STATUS_LABELS } from "@/utils/initiativeUtils";
import {
  DEFAULT_TIMELINE_TIMEFRAME,
  getTimelineWindow,
  overlapsTimelineWindow,
  TIMELINE_TIMEFRAME_LABELS,
  type TimelineTimeframe,
  formatDaysRemaining,
  formatDeadline,
  getRangeWindow,
  PROGRESS_RANGE_LABELS,
  RISK_LABELS,
  type InitiativeProgress,
  type ProgressRange,
} from "@/utils/progressUtils";

const ALL_PROJECTS = "all";

type InitiativesView = "table" | "timeline";
const VIEW_LABELS: Record<InitiativesView, string> = { table: "Table", timeline: "Timeline" };

const TIMEFRAME_OPTIONS: ResponsiveSelectOption[] = (
  Object.keys(TIMELINE_TIMEFRAME_LABELS) as TimelineTimeframe[]
).map((value) => ({ value, label: TIMELINE_TIMEFRAME_LABELS[value] }));

const isTimeframe = (value: string | null): value is TimelineTimeframe =>
  value !== null && value in TIMELINE_TIMEFRAME_LABELS;

const RANGE_OPTIONS: ResponsiveSelectOption[] = (
  Object.keys(PROGRESS_RANGE_LABELS) as ProgressRange[]
).map((value) => ({ value, label: PROGRESS_RANGE_LABELS[value] }));

const TaskProgress: React.FC<{ row: InitiativeProgress }> = ({ row }) => {
  const label = `${row.initiative.name}: ${row.doneCount} of ${row.totalCount} tasks done`;
  return (
    <div className="space-y-1 min-w-32">
      <div className="text-sm tabular-nums">
        {row.doneCount} of {row.totalCount} done
        {row.totalCount > 0 && <span className="text-muted-foreground"> ({row.percentDone}%)</span>}
      </div>
      <ProgressBar
        value={row.percentDone}
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={row.percentDone}
        aria-valuetext={`${row.percentDone}%`}
        className="h-2"
      />
    </div>
  );
};

const RiskBadge: React.FC<{ row: InitiativeProgress }> = ({ row }) =>
  row.risk ? <Badge variant="destructive">At risk: {RISK_LABELS[row.risk]}</Badge> : null;

const InitiativeName: React.FC<{ row: InitiativeProgress; onOpen: (id: string) => void }> = ({ row, onOpen }) => (
  <Button
    variant="link"
    className="h-auto p-0 font-medium text-foreground whitespace-normal text-left"
    onClick={() => onOpen(row.initiative.id)}
  >
    {row.initiative.name}
  </Button>
);

const SummaryCard: React.FC<{ label: string; value: string; detail?: string }> = ({
  label,
  value,
  detail,
}) => (
  <Card>
    <CardHeader>
      <CardDescription>{label}</CardDescription>
      <CardTitle className="text-2xl font-semibold tabular-nums">{value}</CardTitle>
      {detail && <p className="text-xs text-muted-foreground">{detail}</p>}
    </CardHeader>
  </Card>
);

/**
 * The home for planning initiatives: create, review, and edit them across every
 * project. Project and view live in the URL (?project=&view=) so the old
 * per-project Planning address can redirect here.
 */
const Initiatives: React.FC = () => {
  const { projects, initiatives, loading } = useTimeTracking();
  const [searchParams, setSearchParams] = useSearchParams();
  const [range, setRange] = useState<ProgressRange>("month");
  // By id, so the panel shows the initiative's latest saved state after an edit.
  const [detailId, setDetailId] = useState<string | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Initiative | null>(null);

  const requestedProject = searchParams.get("project");
  const projectId =
    requestedProject && projects.some((p) => p.id === requestedProject) ? requestedProject : ALL_PROJECTS;
  const view: InitiativesView = searchParams.get("view") === "timeline" ? "timeline" : "table";
  const requestedTimeframe = searchParams.get("timeframe");
  const timeframe: TimelineTimeframe = isTimeframe(requestedTimeframe)
    ? requestedTimeframe
    : DEFAULT_TIMELINE_TIMEFRAME;

  const updateParams = useCallback(
    (key: "project" | "view" | "timeframe", value: string, fallback: string) => {
      setSearchParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          if (value === fallback) next.delete(key);
          else next.set(key, value);
          return next;
        },
        { replace: true }
      );
    },
    [setSearchParams]
  );
  const setProjectId = (value: string) => updateParams("project", value, ALL_PROJECTS);
  const setView = (value: InitiativesView) => updateParams("view", value, "table");
  const setTimeframe = (value: string) => updateParams("timeframe", value, DEFAULT_TIMELINE_TIMEFRAME);

  const openAdd = useCallback(() => {
    setEditing(null);
    setFormOpen(true);
  }, []);

  const openEdit = useCallback((initiative: Initiative) => {
    setDetailId(null);
    setEditing(initiative);
    setFormOpen(true);
  }, []);

  const pageActions = useMemo(
    () => (
      <Button onClick={openAdd} size="sm">
        <Plus className="w-4 h-4 sm:mr-1" aria-hidden="true" />
        <span className="sr-only sm:not-sr-only">New initiative</span>
      </Button>
    ),
    [openAdd]
  );

  const rangeWindow = useMemo(() => getRangeWindow(range), [range]);
  const selectedProject = projectId === ALL_PROJECTS ? undefined : projectId;
  const { rows, summary } = useInitiativeProgress(rangeWindow, selectedProject);

  const projectOptions = useMemo<ResponsiveSelectOption[]>(
    () => [
      { value: ALL_PROJECTS, label: "All projects" },
      ...projects
        .filter((p) => !p.archived)
        .map((p) => ({ value: p.id, label: p.name })),
    ],
    [projects]
  );

  const rangeLabel = PROGRESS_RANGE_LABELS[range].toLowerCase();

  const summaries = useMemo(
    () =>
      Object.fromEntries(
        rows.map((row) => [
          row.initiative.id,
          { doneCount: row.doneCount, totalCount: row.totalCount, msTotal: row.msTotal },
        ])
      ) as Record<string, InitiativeRowSummary>,
    [rows]
  );

  // One shared window, so every project's timeline lines up on the same months.
  const timelineWindow = useMemo(
    () => getTimelineWindow(timeframe, rows.map((r) => r.initiative)),
    [timeframe, rows]
  );

  // One timeline per project, in project order, so "All projects" stays readable.
  // Only initiatives whose span touches the window are drawn.
  const { timelineGroups, hiddenByTimeframe } = useMemo(() => {
    const visible = rows.filter((r) => overlapsTimelineWindow(r.initiative, timelineWindow));
    return {
      hiddenByTimeframe: rows.length - visible.length,
      timelineGroups: projects
        .map((project) => ({
          project,
          initiatives: visible.filter((r) => r.initiative.projectId === project.id).map((r) => r.initiative),
        }))
        .filter((group) => group.initiatives.length > 0),
    };
  }, [projects, rows, timelineWindow]);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-16">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary" />
      </div>
    );
  }

  return (
    <PageLayout title="Initiatives" actions={pageActions}>
      <div className="max-w-7xl mx-auto px-4 py-4 md:p-6 space-y-6">
        <div className="grid grid-cols-2 gap-2 md:flex md:items-center">
          <ResponsiveSelect
            value={range}
            onValueChange={(v) => setRange(v as ProgressRange)}
            options={RANGE_OPTIONS}
            aria-label="Date range"
            className="w-full md:w-[160px]"
          />
          <ResponsiveSelect
            value={projectId}
            onValueChange={setProjectId}
            options={projectOptions}
            aria-label="Filter by project"
            className="w-full md:w-[200px]"
          />
          <div role="group" aria-label="View" className="col-span-2 flex gap-2 md:col-span-1">
            {(Object.keys(VIEW_LABELS) as InitiativesView[]).map((v) => (
              <Button
                key={v}
                type="button"
                size="sm"
                variant={view === v ? "default" : "outline"}
                aria-pressed={view === v}
                onClick={() => setView(v)}
              >
                {VIEW_LABELS[v]}
              </Button>
            ))}
          </div>
          {view === "timeline" && (
            <ResponsiveSelect
              value={timeframe}
              onValueChange={setTimeframe}
              options={TIMEFRAME_OPTIONS}
              aria-label="Timeline timeframe"
              className="col-span-2 w-full md:col-span-1 md:w-[160px]"
            />
          )}
          <p className="col-span-2 text-sm text-muted-foreground md:col-span-1" aria-live="polite">
            {rows.length} {rows.length === 1 ? "initiative" : "initiatives"}
          </p>
        </div>

        <section aria-labelledby="progress-summary-heading">
          <h2 id="progress-summary-heading" className="sr-only">Summary</h2>
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <SummaryCard label={`Tracked ${rangeLabel}`} value={formatDuration(summary.trackedMs)} />
            <SummaryCard
              label="Counted toward initiatives"
              value={`${summary.linkedPercent}%`}
              detail={`${formatDuration(summary.linkedMs)} of ${formatDuration(summary.trackedMs)}`}
            />
            <SummaryCard label="Active initiatives" value={String(summary.activeInitiatives)} />
            <SummaryCard label="At risk" value={String(summary.atRiskInitiatives)} />
          </div>
        </section>

        <section aria-labelledby="progress-initiatives-heading" className="space-y-3">
          <div>
            <h2 id="progress-initiatives-heading" className="text-lg font-semibold">Initiatives</h2>
            <p className="text-sm text-muted-foreground">
              Counts the Task board tasks linked to each initiative. Link a task from its edit form or from the
              initiative.
            </p>
          </div>

          {rows.length === 0 ? (
            <Card>
              <CardContent className="flex flex-col items-center gap-3 py-8 text-center text-muted-foreground">
                <p>No initiatives yet. Plan an outcome for a project to start tracking progress toward it.</p>
                <Button onClick={openAdd}>
                  <Plus className="w-4 h-4 mr-1" aria-hidden="true" />
                  New initiative
                </Button>
              </CardContent>
            </Card>
          ) : view === "timeline" ? (
            <div className="space-y-6">
              {hiddenByTimeframe > 0 && (
                <p className="text-sm text-muted-foreground">
                  {hiddenByTimeframe} {hiddenByTimeframe === 1 ? "initiative falls" : "initiatives fall"} outside{" "}
                  {TIMELINE_TIMEFRAME_LABELS[timeframe].toLowerCase()}.{" "}
                  <Button variant="link" className="h-auto p-0" onClick={() => setTimeframe("all")}>
                    Show all dates
                  </Button>
                </p>
              )}
              {timelineGroups.map(({ project, initiatives: groupInitiatives }) => (
                <section key={project.id} aria-label={`${project.name} timeline`} className="space-y-2">
                  {projectId === ALL_PROJECTS && <h3 className="text-base font-semibold">{project.name}</h3>}
                  <InitiativeTimeline
                    initiatives={groupInitiatives}
                    onSelect={(initiative) => setDetailId(initiative.id)}
                    summaries={summaries}
                    timelineWindow={timelineWindow}
                  />
                </section>
              ))}
            </div>
          ) : (
            <>
              <div className="hidden md:block rounded-md border">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead scope="col">Initiative</TableHead>
                      <TableHead scope="col">Status</TableHead>
                      <TableHead scope="col">Deadline</TableHead>
                      <TableHead scope="col">Tasks</TableHead>
                      <TableHead scope="col" className="text-right">Hours {rangeLabel}</TableHead>
                      <TableHead scope="col" className="text-right">Hours all time</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {rows.map((row) => (
                      <TableRow key={row.initiative.id}>
                        <TableCell>
                          <div className="space-y-1">
                            <InitiativeName row={row} onOpen={setDetailId} />
                            <div className="text-xs text-muted-foreground">
                              {row.project?.name ?? "Unknown project"}
                            </div>
                            <RiskBadge row={row} />
                          </div>
                        </TableCell>
                        <TableCell>{INITIATIVE_STATUS_LABELS[row.initiative.status]}</TableCell>
                        <TableCell>
                          <div>{formatDeadline(row)}</div>
                          <div className="text-xs text-muted-foreground">{formatDaysRemaining(row)}</div>
                        </TableCell>
                        <TableCell><TaskProgress row={row} /></TableCell>
                        <TableCell className="text-right tabular-nums">{formatDuration(row.msInRange)}</TableCell>
                        <TableCell className="text-right tabular-nums">{formatDuration(row.msTotal)}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>

              <ul className="md:hidden space-y-3" aria-label="Initiatives">
                {rows.map((row) => (
                  <li key={row.initiative.id}>
                    <Card>
                      <CardContent className="space-y-3 pt-4">
                        <div className="space-y-1">
                          <InitiativeName row={row} onOpen={setDetailId} />
                          <div className="text-xs text-muted-foreground">
                            {row.project?.name ?? "Unknown project"} · {INITIATIVE_STATUS_LABELS[row.initiative.status]}
                          </div>
                          <RiskBadge row={row} />
                        </div>
                        <dl className="grid grid-cols-2 gap-2 text-sm">
                          <div>
                            <dt className="text-xs text-muted-foreground">Deadline</dt>
                            <dd>
                              {formatDeadline(row)}
                              {formatDaysRemaining(row) && (
                                <span className="block text-xs text-muted-foreground">{formatDaysRemaining(row)}</span>
                              )}
                            </dd>
                          </div>
                          <div>
                            <dt className="text-xs text-muted-foreground">Hours</dt>
                            <dd className="tabular-nums">
                              {formatDuration(row.msInRange)} {rangeLabel}
                              <span className="block text-xs text-muted-foreground">
                                {formatDuration(row.msTotal)} all time
                              </span>
                            </dd>
                          </div>
                        </dl>
                        <TaskProgress row={row} />
                      </CardContent>
                    </Card>
                  </li>
                ))}
              </ul>
            </>
          )}
        </section>

        <section aria-labelledby="progress-unplanned-heading" className="space-y-3">
          <div>
            <h2 id="progress-unplanned-heading" className="text-lg font-semibold">Unplanned time</h2>
            <p className="text-sm text-muted-foreground">
              Time tracked {rangeLabel} that doesn&apos;t count toward any initiative.
            </p>
          </div>
          {summary.unplannedByProject.length === 0 ? (
            <p className="text-sm text-muted-foreground">None. Everything tracked counts toward an initiative.</p>
          ) : (
            <div className="rounded-md border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead scope="col">Project</TableHead>
                    <TableHead scope="col" className="text-right">Hours</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {summary.unplannedByProject.map(({ project, ms }) => (
                    <TableRow key={project}>
                      <TableCell>{project}</TableCell>
                      <TableCell className="text-right tabular-nums">{formatDuration(ms)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
          <p className="text-sm">
            <Link to="/tasks" className="underline underline-offset-4">Open the Tasks board</Link>
          </p>
        </section>
      </div>

      <InitiativeDetailDialog
        initiative={initiatives.find((i) => i.id === detailId) ?? null}
        open={detailId !== null && initiatives.some((i) => i.id === detailId)}
        onOpenChange={(open) => {
          if (!open) setDetailId(null);
        }}
        onEdit={openEdit}
      />

      <InitiativeDialog
        open={formOpen}
        onOpenChange={(open) => {
          setFormOpen(open);
          if (!open) setEditing(null);
        }}
        mode={editing ? "edit" : "add"}
        projectId={editing?.projectId ?? (projectId === ALL_PROJECTS ? undefined : projectId)}
        initiative={editing ?? undefined}
      />
    </PageLayout>
  );
};

export default Initiatives;
