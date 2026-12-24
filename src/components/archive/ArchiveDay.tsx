import React, { useMemo, useRef } from "react";
import { ChevronRight, CircleCheck, MoreHorizontal, Pencil, Trash2, Undo2 } from "lucide-react";
import { MarkdownDisplay } from "@/components/MarkdownDisplay";
import { DayStrip } from "@/components/archive/DayStrip";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type { DayRecord, Project, Task } from "@/contexts/TimeTrackingContext";
import type { TaskCategory } from "@/config/categories";
import { useIsMobile } from "@/hooks/use-mobile";
import { countTasks, formatClock, formatDayShort, formatMoney, type HourWindow } from "@/utils/archiveUtils";
import { getDayStats } from "@/utils/calculationUtils";
import { formatDuration } from "@/utils/timeUtil";

interface ArchiveDayProps {
  day: DayRecord;
  isOpen: boolean;
  /** When this day was saved from the editor, if it was. */
  savedAt?: Date;
  hours: HourWindow;
  projectMap: Map<string, Project>;
  categoryMap: Map<string, TaskCategory>;
  onToggle: (dayId: string) => void;
  onEdit: (day: DayRecord, taskId?: string) => void;
  onReopen: (day: DayRecord) => void;
  onDelete: (day: DayRecord) => void;
}

const TimeRange: React.FC<{ start: Date; end?: Date }> = ({ start, end }) => (
  <p data-slot="archive-times">
    {formatClock(start)} {end ? `to ${formatClock(end)}` : <span>with no end time</span>}
  </p>
);

/** One archived day: a line that opens to its notes, tasks, and actions. */
export const ArchiveDay: React.FC<ArchiveDayProps> = React.memo(({
  day,
  isOpen,
  savedAt,
  hours,
  projectMap,
  categoryMap,
  onToggle,
  onEdit,
  onReopen,
  onDelete,
}) => {
  const isMobile = useIsMobile();
  const stats = useMemo(() => getDayStats(day, projectMap, categoryMap), [day, projectMap, categoryMap]);
  const name = formatDayShort(day.startTime);
  const detailId = `archive-day-${day.id}`;

  // A dialog opened from the menu waits for the menu to give focus back to its
  // button, so the dialog can return focus there too.
  const afterMenuRef = useRef<(() => void) | null>(null);
  const handleMenuClosed = () => {
    afterMenuRef.current?.();
    afterMenuRef.current = null;
  };

  const renderTask = (task: Task) => {
    const category = categoryMap.get(task.category ?? "");
    const value = getDayStats({ ...day, tasks: [task] }, projectMap, categoryMap).revenue;
    return (
      <li key={task.id} data-slot="archive-task">
        <TimeRange start={task.startTime} end={task.endTime} />
        <div data-slot="archive-task-text">
          <h4 data-slot="archive-task-title">
            <button type="button" onClick={() => onEdit(day, task.id)}>
              <span className="sr-only">Edit</span> {task.title}
              <Pencil aria-hidden="true" />
            </button>
          </h4>
          {task.project && (
            <p data-slot="archive-task-project">
              {task.project}
              {task.client && `, ${task.client}`}
            </p>
          )}
          {task.description && (
            <div data-slot="task-description">
              <MarkdownDisplay content={task.description} />
            </div>
          )}
        </div>
        <p data-slot="archive-task-category">
          {category && (
            <>
              <span data-slot="blaze" style={{ "--blaze": category.color } as React.CSSProperties} aria-hidden="true" />
              {category.name}
            </>
          )}
        </p>
        <p data-slot="archive-duration">{formatDuration(task.duration ?? 0)}</p>
        <p data-slot="archive-value">{value > 0 && formatMoney(value)}</p>
      </li>
    );
  };

  return (
    <li data-slot="archive-day" data-open={isOpen ? "" : undefined}>
      <div data-slot="archive-day-line">
        <ChevronRight data-slot="archive-chevron" aria-hidden="true" />
        <h3 data-slot="archive-date">
          <button
            type="button"
            aria-expanded={isOpen}
            aria-controls={isOpen ? detailId : undefined}
            onClick={() => onToggle(day.id)}
          >
            {name}
          </button>
        </h3>
        <TimeRange start={day.startTime} end={day.endTime} />
        <DayStrip day={day} hours={hours} categoryMap={categoryMap} />
        <p data-slot="archive-count">{countTasks(day.tasks.length)}</p>
        <p data-slot="archive-duration">
          <span className="sr-only">Total: </span>
          {formatDuration(stats.totalMs)}
        </p>
        <p data-slot="archive-value">
          {stats.revenue > 0 && (
            <>
              <span className="sr-only">Revenue: </span>
              {formatMoney(stats.revenue)}
            </>
          )}
        </p>
      </div>

      {isOpen && (
        <div id={detailId} data-slot="archive-day-detail">
          {day.notes && (
            <div data-slot="archive-notes">
              <span className="sr-only">Notes: </span>
              <MarkdownDisplay content={day.notes} />
            </div>
          )}
          {day.tasks.length > 0 && <ul aria-label={`Tasks on ${name}`}>{day.tasks.map(renderTask)}</ul>}
          <div data-slot="archive-day-foot">
            <Button variant="outline" className="h-11 border max-md:flex-1" onClick={() => onEdit(day)}>
              <Pencil aria-hidden="true" />
              Edit day
            </Button>
            {!isMobile && (
              <Button variant="ghost" className="h-11" onClick={() => onReopen(day)}>
                <Undo2 aria-hidden="true" />
                Reopen day
              </Button>
            )}
            {savedAt && (
              <p data-slot="archive-saved">
                <CircleCheck aria-hidden="true" />
                Saved {formatClock(savedAt)}
              </p>
            )}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="icon" className="size-11" aria-label={`More actions for ${name}`}>
                  <MoreHorizontal aria-hidden="true" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" onCloseAutoFocus={handleMenuClosed}>
                {isMobile && (
                  <DropdownMenuItem onClick={() => (afterMenuRef.current = () => onReopen(day))}>
                    <Undo2 className="mr-2 size-4" />
                    Reopen day
                  </DropdownMenuItem>
                )}
                <DropdownMenuItem
                  variant="destructive"
                  onClick={() => (afterMenuRef.current = () => onDelete(day))}
                >
                  <Trash2 className="mr-2 size-4" />
                  Delete day
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
      )}
    </li>
  );
});
ArchiveDay.displayName = "ArchiveDay";
