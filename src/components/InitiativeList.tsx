import React from "react";
import { InitiativeTrail } from "@/components/InitiativeTrail";
import { StatusSign } from "@/components/StatusSign";
import { INITIATIVE_STATUS_LABELS } from "@/utils/initiativeUtils";
import {
  formatDaysRemaining,
  formatDeadline,
  PROGRESS_RANGE_LABELS,
  RISK_LABELS,
  type InitiativeProgress,
  type ProgressRange,
} from "@/utils/progressUtils";
import { formatDuration } from "@/utils/timeUtil";

interface InitiativeListProps {
  rows: InitiativeProgress[];
  range: ProgressRange;
  onOpen: (id: string) => void;
}

/** "5 of 8 done, 1 blocked". */
export const TaskCounts: React.FC<{ row: InitiativeProgress }> = ({ row }) =>
  row.totalCount === 0 ? (
    <p data-slot="initiative-counts">No tasks linked yet</p>
  ) : (
    <p data-slot="initiative-counts" data-blocked={row.blockedCount > 0 ? "" : undefined}>
      {row.doneCount} of {row.totalCount} <span className="sr-only">tasks </span>done
      {row.blockedCount > 0 && (
        <>
          , <strong data-slot="initiative-blocked">{row.blockedCount} blocked</strong>
        </>
      )}
    </p>
  );

/**
 * Every initiative on one ruled sheet: columns when there is room, stacked when
 * there isn't. The column headings are only drawn, so each value names itself
 * for screen readers. Styled in `src/styles/initiatives.css`.
 */
export const InitiativeList: React.FC<InitiativeListProps> = ({ rows, range, onOpen }) => (
  <div data-slot="task-sheet">
    <div data-slot="initiative-columns" aria-hidden="true">
      <span>Initiative</span>
      <span>Tasks</span>
      <span>Deadline</span>
      <span>{PROGRESS_RANGE_LABELS[range]}</span>
    </div>
    <ul aria-label="Initiatives">
      {rows.map((row) => {
        const daysLeft = formatDaysRemaining(row);
        return (
          <li key={row.initiative.id} data-slot="initiative-row">
            <div data-slot="initiative-main">
              <h3 data-slot="initiative-name">
                <button type="button" onClick={() => onOpen(row.initiative.id)}>
                  {row.initiative.name}
                </button>
              </h3>
              <p data-slot="initiative-meta">
                {row.project?.name ?? "Unknown project"},{" "}
                {INITIATIVE_STATUS_LABELS[row.initiative.status].toLowerCase()}
              </p>
              {row.risk && (
                <p data-slot="initiative-risk">
                  <StatusSign status="blocked" />
                  At risk: {RISK_LABELS[row.risk].toLowerCase()}
                </p>
              )}
            </div>
            <div data-slot="initiative-tasks">
              <InitiativeTrail done={row.doneCount} blocked={row.blockedCount} total={row.totalCount} />
              <TaskCounts row={row} />
            </div>
            <p data-slot="initiative-deadline">
              {row.deadline && <span className="sr-only">Deadline: </span>}
              <span data-part="date">{formatDeadline(row)}</span>
              {daysLeft && (
                <>
                  <span className="sr-only">, </span>
                  <span data-part="days">{daysLeft}</span>
                </>
              )}
            </p>
            <p data-slot="initiative-hours">
              <span className="sr-only">Tracked {PROGRESS_RANGE_LABELS[range].toLowerCase()}: </span>
              <span data-part="range">{formatDuration(row.msInRange)}</span>
              {range !== "all" && (
                <>
                  <span className="sr-only">, </span>
                  <span data-part="total">{formatDuration(row.msTotal)} total</span>
                </>
              )}
            </p>
          </li>
        );
      })}
    </ul>
  </div>
);
