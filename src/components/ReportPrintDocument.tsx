// src/components/ReportPrintDocument.tsx
// Print-only report document: a standard header (report type title, client,
// reporting period, author, and role) above the report body. WrittenReport
// mounts it in the print portal; public/print.css shows it and hides the rest
// of the app, so Print / PDF produces just the templated report.

import { MarkdownDisplay } from "@/components/MarkdownDisplay";

export interface ReportPrintMeta {
  /** Report type, e.g. "Weekly Report" — the printed title. */
  title: string;
  /** Client the report is for, when known. */
  client?: string;
  /** Selected project, when the report is filtered to one. */
  project?: string;
  /** Reporting period label, e.g. "Dec 7 – Dec 13, 2025". */
  period?: string;
  /** Author name (email fallback applied by the caller). */
  author?: string;
  /** Author role / job title. */
  role?: string;
}

export function ReportPrintDocument({
  meta,
  summary,
}: {
  meta: ReportPrintMeta;
  summary: string;
}) {
  return (
    <div className="report-print-document">
      <header className="report-print-header">
        <h1 className="report-print-title">{meta.title}</h1>
        {meta.client && <p className="report-print-client">{meta.client}</p>}
        {(meta.period || meta.author || meta.role || meta.project) && (
          <dl className="report-print-meta">
            {meta.period && (
              <>
                <dt>Period</dt>
                <dd>{meta.period}</dd>
              </>
            )}
            {meta.author && (
              <>
                <dt>Prepared by</dt>
                <dd>{meta.author}</dd>
              </>
            )}
            {meta.role && (
              <>
                <dt>Role</dt>
                <dd>{meta.role}</dd>
              </>
            )}
            {meta.project && (
              <>
                <dt>Project</dt>
                <dd>{meta.project}</dd>
              </>
            )}
          </dl>
        )}
      </header>
      <MarkdownDisplay content={summary} className="summary-print-markdown whitespace-normal!" />
    </div>
  );
}
