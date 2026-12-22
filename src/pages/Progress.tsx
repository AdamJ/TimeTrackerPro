import React, { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { PageLayout } from "@/components/PageLayout";
import { Badge } from "@/components/ui/badge";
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
import { useTimeTracking } from "@/hooks/useTimeTracking";
import { useInitiativeProgress } from "@/hooks/useInitiativeProgress";
import { formatDuration } from "@/utils/reportUtils";
import { INITIATIVE_STATUS_LABELS } from "@/utils/initiativeUtils";
import {
  getRangeWindow,
  PROGRESS_RANGE_LABELS,
  RISK_LABELS,
  type InitiativeProgress,
  type ProgressRange,
} from "@/utils/progressUtils";

const ALL_PROJECTS = "all";

const RANGE_OPTIONS: ResponsiveSelectOption[] = (
  Object.keys(PROGRESS_RANGE_LABELS) as ProgressRange[]
).map((value) => ({ value, label: PROGRESS_RANGE_LABELS[value] }));

function formatDeadline(row: InitiativeProgress): string {
  if (!row.deadline) return "No deadline";
  const { deadlineType, deadlineQuarter, deadlineYear } = row.initiative;
  if (deadlineType === "quarter" && deadlineQuarter && deadlineYear) {
    return `Q${deadlineQuarter} ${deadlineYear}`;
  }
  return row.deadline.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

function formatDaysRemaining(row: InitiativeProgress): string {
  if (row.daysRemaining === null) return "";
  if (row.initiative.status === "done") return "";
  if (row.daysRemaining === 0) return "Due today";
  if (row.daysRemaining < 0) {
    const n = Math.abs(row.daysRemaining);
    return `${n} ${n === 1 ? "day" : "days"} overdue`;
  }
  return `${row.daysRemaining} ${row.daysRemaining === 1 ? "day" : "days"} left`;
}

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

const InitiativeName: React.FC<{ row: InitiativeProgress }> = ({ row }) =>
  row.project ? (
    <Link
      to={`/projects/${row.project.id}/planning`}
      className="font-medium underline-offset-4 hover:underline focus-visible:underline"
    >
      {row.initiative.name}
    </Link>
  ) : (
    <span className="font-medium">{row.initiative.name}</span>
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

const Progress: React.FC = () => {
  const { projects, loading } = useTimeTracking();
  const [range, setRange] = useState<ProgressRange>("month");
  const [projectId, setProjectId] = useState<string>(ALL_PROJECTS);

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

  if (loading) {
    return (
      <div className="flex items-center justify-center py-16">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary" />
      </div>
    );
  }

  return (
    <PageLayout title="Progress">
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
              Estimated from each initiative&apos;s project and dates: board tasks in the same project with time
              tracked between the start date and deadline.
            </p>
          </div>

          {rows.length === 0 ? (
            <Card>
              <CardContent className="py-8 text-center text-muted-foreground">
                No initiatives yet. Add one from a project&apos;s{" "}
                <Link to="/projectlist" className="underline underline-offset-4">Planning</Link> page.
              </CardContent>
            </Card>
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
                      <TableHead scope="col" className="text-right">Hours total</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {rows.map((row) => (
                      <TableRow key={row.initiative.id}>
                        <TableCell>
                          <div className="space-y-1">
                            <InitiativeName row={row} />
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
                        <TableCell className="text-right tabular-nums">{formatDuration(row.msInSpan)}</TableCell>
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
                          <InitiativeName row={row} />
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
                                {formatDuration(row.msInSpan)} total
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
    </PageLayout>
  );
};

export default Progress;
