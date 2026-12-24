import React from "react";
import type { PlannedTaskStatus } from "@/contexts/TimeTrackingContext";

const SIGNS: Record<PlannedTaskStatus, React.ReactNode> = {
  todo: <circle data-part="plate" cx="10" cy="10" r="7.5" />,
  in_progress: (
    <>
      <circle data-part="plate" cx="10" cy="10" r="7.5" />
      <circle data-part="dot" cx="10" cy="10" r="3.6" />
    </>
  ),
  blocked: (
    <>
      <path data-part="plate" d="M6.9 2.5h6.2l4.4 4.4v6.2l-4.4 4.4H6.9l-4.4-4.4V6.9z" />
      <path data-part="mark" d="M6.5 10h7" />
    </>
  ),
  done: (
    <>
      <circle data-part="plate" cx="10" cy="10" r="7.5" />
      <path data-part="mark" d="M6 10.3l2.8 2.8L14 7.5" />
    </>
  ),
};

/**
 * A small trail sign for a board task's status. Each status has its own shape,
 * so it doesn't rely on color. Decorative: always put the status in words next
 * to it. Styled in `src/styles/tasks.css`.
 */
export const StatusSign: React.FC<{ status: PlannedTaskStatus }> = ({ status }) => (
  <svg data-slot="status-sign" data-status={status} viewBox="0 0 20 20" aria-hidden="true">
    {SIGNS[status]}
  </svg>
);
