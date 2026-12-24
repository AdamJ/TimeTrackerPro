import React from "react";
import { StatusSign } from "@/components/StatusSign";
import type { Project } from "@/contexts/TimeTrackingContext";
import { INITIATIVE_STATUS_LABELS, resolveInitiativeStart } from "@/utils/initiativeUtils";
import { formatDeadline, RISK_LABELS, type InitiativeProgress, type TimelineWindow } from "@/utils/progressUtils";

export interface InitiativeTimelineGroup {
  project: Project;
  rows: InitiativeProgress[];
}

interface InitiativeTimelineProps {
  groups: InitiativeTimelineGroup[];
  onOpen: (id: string) => void;
  /** The span to draw, in whole months. */
  timelineWindow: TimelineWindow;
}

const MS_PER_DAY = 24 * 60 * 60 * 1000;
/** Percent of the chart a deadline label needs beside its bar. */
const LABEL_ROOM = 24;

const formatDay = (date: Date, withYear: boolean) =>
  date.toLocaleDateString("en-US", { month: "short", day: "numeric", ...(withYear && { year: "numeric" }) });

/** About a dozen months at most. January and the first one carry the year when the span crosses one. */
const getMonths = ({ start, end }: TimelineWindow) => {
  const count = (end.getFullYear() - start.getFullYear()) * 12 + end.getMonth() - start.getMonth() + 1;
  const step = Math.max(1, Math.ceil(count / 12));
  const crossesYear = start.getFullYear() !== end.getFullYear();
  return Array.from({ length: Math.ceil(count / step) }, (_, i) => {
    const date = new Date(start.getFullYear(), start.getMonth() + i * step, 1);
    const showYear = crossesYear && (i === 0 || date.getMonth() < step);
    return {
      date,
      label: date.toLocaleDateString("en-US", { month: "short", ...(showYear && { year: "numeric" }) }),
    };
  });
};

/**
 * Every project's initiatives against the same months. The chart is hidden from
 * screen readers, and each row says the same thing in words. Styled in
 * `src/styles/initiatives.css`.
 */
export const InitiativeTimeline: React.FC<InitiativeTimelineProps> = ({ groups, onOpen, timelineWindow }) => {
  const { start: windowStart, end: windowEnd } = timelineWindow;
  const today = new Date();
  const toPercent = (date: Date) => {
    const share = (date.getTime() - windowStart.getTime()) / (windowEnd.getTime() - windowStart.getTime());
    return Math.min(Math.max(share, 0), 1) * 100;
  };
  const months = getMonths(timelineWindow);
  const showToday = today >= windowStart && today <= windowEnd;

  const renderBar = (row: InitiativeProgress) => {
    const start = resolveInitiativeStart(row.initiative);
    const deadline = row.deadline ?? new Date(start.getTime() + MS_PER_DAY);
    const left = toPercent(start);
    const right = toPercent(deadline);
    const startsBefore = start < windowStart;
    const endsAfter = deadline > windowEnd;
    const label =
      row.deadline && row.initiative.deadlineType === "date" ? formatDay(row.deadline, endsAfter) : formatDeadline(row);
    const labelAt = right <= 100 - LABEL_ROOM ? "after" : right - left >= LABEL_ROOM ? "inside" : "before";

    return (
      <div data-slot="timeline-track" aria-hidden="true">
        <div
          data-slot="timeline-bar"
          data-starts-before={startsBefore ? "" : undefined}
          data-ends-after={endsAfter ? "" : undefined}
          style={{ left: `${left}%`, width: `${right - left}%` }}
        >
          <div data-part="done" style={{ width: `${row.percentDone}%` }} />
        </div>
        <span
          data-slot="timeline-deadline"
          data-at={labelAt}
          style={labelAt === "after" ? { left: `${right}%` } : { right: `${100 - (labelAt === "inside" ? right : left)}%` }}
        >
          {label}
        </span>
      </div>
    );
  };

  return (
    <div data-slot="task-sheet">
      <div data-slot="timeline">
        <div data-slot="timeline-months" data-many={months.length > 6 ? "" : undefined} aria-hidden="true">
          <div data-slot="timeline-scale">
            {months.map(({ date, label }) => (
              <span key={date.getTime()} style={{ left: `${toPercent(date)}%` }}>
                {label}
              </span>
            ))}
            {showToday && (
              <span data-slot="timeline-today" style={{ "--today": `${toPercent(today)}%` } as React.CSSProperties}>
                Today
              </span>
            )}
          </div>
        </div>
        <div data-slot="timeline-body">
          <div data-slot="timeline-lines" aria-hidden="true">
            {months.map(({ date }) => (
              <span key={date.getTime()} style={{ left: `${toPercent(date)}%` }} />
            ))}
            {showToday && <span data-part="today" style={{ left: `${toPercent(today)}%` }} />}
          </div>
          {groups.map(({ project, rows }) => (
            <section key={project.id} data-slot="timeline-project" aria-label={`${project.name} timeline`}>
              <h3 data-slot="timeline-project-name">{project.name}</h3>
              <ul>
                {rows.map((row) => (
                  <li key={row.initiative.id} data-slot="timeline-row">
                    <div data-slot="initiative-main">
                      <h4 data-slot="initiative-name">
                        <button type="button" onClick={() => onOpen(row.initiative.id)}>
                          {row.initiative.name}
                        </button>
                      </h4>
                      <p data-slot="initiative-meta">
                        {INITIATIVE_STATUS_LABELS[row.initiative.status]}
                        {row.totalCount > 0 && `, ${row.doneCount} of ${row.totalCount} done`}
                        <span className="sr-only">
                          , {formatDay(resolveInitiativeStart(row.initiative), true)} to {formatDeadline(row)}
                        </span>
                      </p>
                      {row.risk && (
                        <p data-slot="initiative-risk">
                          <StatusSign status="blocked" />
                          <span>
                            <span className="sr-only">At risk: </span>
                            {RISK_LABELS[row.risk]}
                          </span>
                        </p>
                      )}
                    </div>
                    {renderBar(row)}
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      </div>
    </div>
  );
};
