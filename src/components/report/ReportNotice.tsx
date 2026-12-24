import React from "react";

interface ReportNoticeProps {
  title: string;
  children: React.ReactNode;
  action?: React.ReactNode;
  /** Error and undo notices are filled, so they stand out from the sheet. */
  tone?: "plain" | "dark" | "error";
}

/** One line that says what happened and offers the next step. */
export const ReportNotice: React.FC<ReportNoticeProps> = ({ title, children, action, tone = "plain" }) => (
  <div data-slot="report-notice" data-tone={tone}>
    <div>
      <p data-part="title">{title}</p>
      <p>{children}</p>
    </div>
    {action}
  </div>
);
