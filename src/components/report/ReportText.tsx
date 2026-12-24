import React, { useMemo } from "react";
import { MarkdownDisplay } from "@/components/MarkdownDisplay";
import { stripReportTitleBlock } from "@/utils/reportUtils";
import { splitReportHours } from "@/utils/reportWeeks";

/** A report as it reads: no repeated title, and its hours as bars. */
export const ReportText: React.FC<{ text: string }> = ({ text }) => {
  const body = useMemo(() => stripReportTitleBlock(text).replace(/^\s*## Overview\s*\n/, ""), [text]);
  const hours = useMemo(() => splitReportHours(body), [body]);

  if (!body.trim()) return <p>This report is empty.</p>;
  if (!hours) return <MarkdownDisplay content={body} className="whitespace-normal!" />;
  return (
    <>
      <MarkdownDisplay content={hours.before} className="whitespace-normal!" />
      <h2>Time by project</h2>
      <ul data-slot="report-hours">
        {hours.rows.map(({ project, label, share }) => (
          <li key={project}>
            <span>{project}</span>
            <span aria-hidden="true" data-part="bar" style={{ "--share": share } as React.CSSProperties} />{" "}
            <span data-part="time">{label}</span>
          </li>
        ))}
      </ul>
      <MarkdownDisplay content={hours.after} className="whitespace-normal!" />
    </>
  );
};
