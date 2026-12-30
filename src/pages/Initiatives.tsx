import React, { useCallback, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { ChartNoAxesGantt, List, Plus, type LucideIcon } from "lucide-react";
import { OlderDays } from "@/components/OlderDays";
import { PageLayout } from "@/components/PageLayout";
import { Button } from "@/components/ui/button";
import { InitiativeDetailDialog } from "@/components/InitiativeDetailDialog";
import { InitiativeDialog } from "@/components/InitiativeDialog";
import { InitiativeList } from "@/components/InitiativeList";
import { InitiativeTimeline } from "@/components/InitiativeTimeline";
import { ResponsiveSelect, type ResponsiveSelectOption } from "@/components/ui/responsive-select";
import type { Initiative } from "@/contexts/TimeTrackingContext";
import { useTimeTracking } from "@/hooks/useTimeTracking";
import { useInitiativeProgress } from "@/hooks/useInitiativeProgress";
import { formatDuration } from "@/utils/timeUtil";
import {
  DEFAULT_TIMELINE_TIMEFRAME,
  getTimelineWindow,
  overlapsTimelineWindow,
  TIMELINE_TIMEFRAME_LABELS,
  getRangeWindow,
  PROGRESS_RANGE_LABELS,
  type ProgressRange,
  type TimelineTimeframe,
} from "@/utils/progressUtils";

const ALL_PROJECTS = "all";

type InitiativesView = "table" | "timeline";
// "table" is the list's name in saved links.
const VIEWS: { view: InitiativesView; label: string; icon: LucideIcon }[] = [
  { view: "table", label: "List", icon: List },
  { view: "timeline", label: "Timeline", icon: ChartNoAxesGantt },
];
const BAR_SELECT = "h-11 w-full gap-2 rounded-[12px] border-border bg-card px-3.5 font-medium md:w-auto";

const TIMEFRAME_OPTIONS: ResponsiveSelectOption[] = (
  Object.keys(TIMELINE_TIMEFRAME_LABELS) as TimelineTimeframe[]
).map((value) => ({ value, label: TIMELINE_TIMEFRAME_LABELS[value] }));

const isTimeframe = (value: string | null): value is TimelineTimeframe =>
  value !== null && value in TIMELINE_TIMEFRAME_LABELS;

const RANGE_OPTIONS: ResponsiveSelectOption[] = (
  Object.keys(PROGRESS_RANGE_LABELS) as ProgressRange[]
).map((value) => ({ value, label: PROGRESS_RANGE_LABELS[value] }));

const Figure: React.FC<{ label: string; shortLabel: string; value: string; detail?: string }> = ({
  label,
  shortLabel,
  value,
  detail,
}) => (
  <div>
    <dt>
      <span data-part="long">{label}</span>
      <span data-part="short">{shortLabel}</span>
    </dt>
    <dd>
      {value}
      {detail && <span data-part="detail">{detail}</span>}
    </dd>
  </div>
);

/**
 * The home for planning initiatives: create, review, and edit them across every
 * project. Project and view live in the URL (?project=&view=) so the old
 * per-project Planning address can redirect here.
 */
const Initiatives: React.FC = () => {
  const { projects, initiatives, archiveSince, loading } = useTimeTracking();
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
      <Button onClick={openAdd}>
        <Plus className="mr-1 size-4" aria-hidden="true" />
        <span>
          New <span className="sr-only sm:not-sr-only">initiative</span>
        </span>
      </Button>
    ),
    [openAdd]
  );

  const rangeWindow = useMemo(() => getRangeWindow(range), [range]);
  const isMissingDays = Boolean(archiveSince && (!rangeWindow.start || rangeWindow.start < archiveSince));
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

  const unplannedMs = summary.trackedMs - summary.linkedMs;
  const rangeLabel = PROGRESS_RANGE_LABELS[range].toLowerCase();

  // One shared window, so every project lines up on the same months.
  const timelineWindow = useMemo(
    () => getTimelineWindow(timeframe, rows.map((r) => r.initiative)),
    [timeframe, rows]
  );

  // Grouped by project, in project order.
  // Only initiatives whose span touches the window are drawn.
  const { timelineGroups, hiddenByTimeframe } = useMemo(() => {
    const visible = rows.filter((r) => overlapsTimelineWindow(r.initiative, timelineWindow));
    return {
      hiddenByTimeframe: rows.length - visible.length,
      timelineGroups: projects
        .map((project) => ({
          project,
          rows: visible.filter((r) => r.initiative.projectId === project.id),
        }))
        .filter((group) => group.rows.length > 0),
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
    <PageLayout title="Initiatives" description="Goals your board tasks add up to" actions={pageActions}>
      <div className="mx-auto max-w-7xl px-4 py-4 md:p-6">
        <div data-slot="initiatives-page" className="space-y-6">
          <div className="grid grid-cols-2 gap-2 md:flex md:flex-wrap md:items-center">
            <ResponsiveSelect
              value={range}
              onValueChange={(v) => setRange(v as ProgressRange)}
              options={RANGE_OPTIONS}
              aria-label="Date range"
              className={BAR_SELECT}
            />
            <ResponsiveSelect
              value={projectId}
              onValueChange={setProjectId}
              options={projectOptions}
              aria-label="Filter by project"
              className={BAR_SELECT}
            />
            {view === "timeline" && (
              <ResponsiveSelect
                value={timeframe}
                onValueChange={setTimeframe}
                options={TIMEFRAME_OPTIONS}
                aria-label="Timeline timeframe"
                className={`${BAR_SELECT} col-span-2`}
              />
            )}
            <div role="group" aria-label="View" data-slot="view-switch" className="col-span-2 md:ml-auto">
              {VIEWS.map(({ view: option, label, icon: Icon }) => (
                <button
                  key={option}
                  type="button"
                  data-slot="view-switch-option"
                  className="max-md:flex-1"
                  aria-pressed={view === option}
                  onClick={() => setView(option)}
                >
                  <Icon className="size-4 shrink-0" aria-hidden="true" />
                  {label}
                </button>
              ))}
            </div>
            <p className="sr-only" aria-live="polite">
              {rows.length} {rows.length === 1 ? "initiative" : "initiatives"}
            </p>
          </div>

          <section aria-labelledby="progress-summary-heading">
            <h2 id="progress-summary-heading" className="sr-only">Summary</h2>
            <dl data-slot="initiative-figures">
              <Figure
                label={`Tracked ${rangeLabel}`}
                shortLabel="Tracked"
                value={formatDuration(summary.trackedMs)}
              />
              <Figure
                label="Counted toward initiatives"
                shortLabel="Toward initiatives"
                value={`${summary.linkedPercent}%`}
                detail={`${formatDuration(summary.linkedMs)} of ${formatDuration(summary.trackedMs)}`}
              />
              <Figure label="Active initiatives" shortLabel="Active" value={String(summary.activeInitiatives)} />
              <Figure label="At risk" shortLabel="At risk" value={String(summary.atRiskInitiatives)} />
            </dl>
          </section>

          {isMissingDays && <OlderDays>Counts the last 14 days.</OlderDays>}

          <section aria-labelledby="progress-initiatives-heading" className="space-y-3">
            <h2 id="progress-initiatives-heading" className="sr-only">Initiatives</h2>

            {rows.length === 0 ? (
              <div data-slot="task-sheet">
                <div className="flex flex-col items-center gap-4 px-6 py-10 text-center">
                  <p>No initiatives yet. Add a goal for a project, then link board tasks to it.</p>
                  <Button onClick={openAdd}>
                    <Plus className="mr-1 size-4" aria-hidden="true" />
                    New initiative
                  </Button>
                </div>
              </div>
            ) : view === "timeline" ? (
              <>
                {hiddenByTimeframe > 0 && (
                  <p className="text-sm text-muted-foreground">
                    {hiddenByTimeframe} {hiddenByTimeframe === 1 ? "initiative falls" : "initiatives fall"} outside{" "}
                    {TIMELINE_TIMEFRAME_LABELS[timeframe].toLowerCase()}.{" "}
                    <Button variant="link" className="h-auto p-0" onClick={() => setTimeframe("all")}>
                      Show all dates
                    </Button>
                  </p>
                )}
                {timelineGroups.length > 0 && (
                  <InitiativeTimeline groups={timelineGroups} onOpen={setDetailId} timelineWindow={timelineWindow} />
                )}
              </>
            ) : (
              <InitiativeList rows={rows} range={range} onOpen={setDetailId} />
            )}
          </section>

          <section aria-labelledby="progress-unplanned-heading" data-slot="unplanned-time">
            <div>
              <h2 id="progress-unplanned-heading">Unplanned time</h2>
              <p>
                {unplannedMs > 0
                  ? `${formatDuration(unplannedMs)} tracked ${rangeLabel} doesn't count toward an initiative.`
                  : summary.trackedMs > 0
                    ? `Everything tracked ${rangeLabel} counts toward an initiative.`
                    : `No time tracked ${rangeLabel}.`}
              </p>
            </div>
            {unplannedMs > 0 && (
              <ul aria-label="Unplanned time by project">
                {summary.unplannedByProject.map(({ project, ms }) => (
                  <li key={project}>
                    <span>{project}</span> <span>{formatDuration(ms)}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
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
