import React, { useCallback, useEffect, useRef, useState } from "react";
import { createPortal, flushSync } from "react-dom";
import { Check, CircleAlert, CircleCheck, Copy, Download, MoreHorizontal, Pencil, Printer, Share2, Trash2 } from "lucide-react";
import { ReportPrintDocument, type ReportPrintMeta } from "@/components/ReportPrintDocument";
import { ReportText } from "@/components/report/ReportText";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Textarea } from "@/components/ui/textarea";
import { useIsMobile } from "@/hooks/use-mobile";
import type { SavedReport } from "@/hooks/useReportStorage";
import { formatClock } from "@/utils/archiveUtils";
import { stripReportTitleBlock } from "@/utils/reportUtils";

interface WrittenReportProps {
  report: SavedReport;
  /** "Team update", for labels. */
  name: string;
  isStored: boolean;
  onChange: (text: string) => void;
  onDelete: () => void;
  /** Standard header for the print document. */
  printMeta: ReportPrintMeta;
}

const SAVE_DELAY_MS = 300;

const slugify = (label: string) =>
  label
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

function download(text: string, weekLabel: string, extension: "txt" | "md") {
  const url = URL.createObjectURL(new Blob([text], { type: extension === "md" ? "text/markdown" : "text/plain" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = `report-${slugify(weekLabel)}.${extension}`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

// Puts the page into print mode synchronously, so the report is in the DOM when
// the print dialog takes its copy. The body class makes public/print.css hide
// everything else, and document.title names the PDF. Undone on afterprint.
function beginPrintMode(setPrinting: (printing: boolean) => void, meta: ReportPrintMeta) {
  if (document.body.classList.contains("print-summary-mode")) return;
  flushSync(() => setPrinting(true));
  document.body.classList.add("print-summary-mode");
  const previousTitle = document.title;
  document.title = [meta.title, meta.client, meta.period].filter(Boolean).join(" — ");
  const cleanup = () => {
    document.body.classList.remove("print-summary-mode");
    document.title = previousTitle;
    window.removeEventListener("afterprint", cleanup);
    setPrinting(false);
  };
  window.addEventListener("afterprint", cleanup);
}

function formatSavedAt(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return date.toDateString() === new Date().toDateString()
    ? formatClock(date)
    : date.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

/** A report with its actions. Mount it anew for each report and each new version: it reads the text once. */
export const WrittenReport: React.FC<WrittenReportProps> = ({ report, name, isStored, onChange, onDelete, printMeta }) => {
  const isMobile = useIsMobile();
  const [text, setText] = useState(report.text);
  const [isEditing, setIsEditing] = useState(false);
  const [isPrinting, setIsPrinting] = useState(false);
  const [isCopied, setIsCopied] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const deletingRef = useRef(false);

  // Edits are saved shortly after typing stops, and right away on leaving.
  const pendingRef = useRef<{ text: string; timer: ReturnType<typeof setTimeout> } | null>(null);
  const onChangeRef = useRef(onChange);
  useEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);
  const savePending = useCallback(() => {
    if (!pendingRef.current) return;
    clearTimeout(pendingRef.current.timer);
    const { text: pendingText } = pendingRef.current;
    pendingRef.current = null;
    onChangeRef.current(pendingText);
  }, []);
  useEffect(() => savePending, [savePending]);

  const handleText = (value: string) => {
    setText(value);
    if (pendingRef.current) clearTimeout(pendingRef.current.timer);
    pendingRef.current = { text: value, timer: setTimeout(savePending, SAVE_DELAY_MS) };
  };

  // Browser print shortcuts print the report too, not the whole page.
  useEffect(() => {
    const handleBeforePrint = () => beginPrintMode(setIsPrinting, printMeta);
    window.addEventListener("beforeprint", handleBeforePrint);
    return () => window.removeEventListener("beforeprint", handleBeforePrint);
  }, [printMeta]);
  const print = () => {
    beginPrintMode(setIsPrinting, printMeta);
    window.print();
  };

  useEffect(() => {
    if (!isCopied) return;
    const timer = setTimeout(() => setIsCopied(false), 2000);
    return () => clearTimeout(timer);
  }, [isCopied]);
  const copy = () => {
    navigator.clipboard
      ?.writeText(text)
      .then(() => setIsCopied(true))
      .catch(() => undefined);
  };
  const canShare = typeof navigator.share === "function";
  const share = () => {
    navigator.share({ title: `${name}, ${report.weekLabel}`, text }).catch((error: { name?: string } | undefined) => {
      // Closing the share sheet isn't a failure.
      if (error?.name !== "AbortError") copy();
    });
  };

  const sharesFirst = isMobile && canShare;
  const copyIcon = isCopied ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />;

  return (
    <>
      <div data-slot="report-toolbar">
        <p data-slot="report-saved" data-failed={!isStored || undefined}>
          {isStored ? <CircleCheck aria-hidden="true" /> : <CircleAlert aria-hidden="true" />}
          {isStored ? (
            <span>
              Saved <span data-part="time">{formatSavedAt(report.generatedAt)}</span>
            </span>
          ) : (
            "Not saved. This device is out of room."
          )}
        </p>
        <div>
          <Button
            variant="outline"
            className="h-11 border px-3.5"
            onClick={() => {
              savePending();
              flushSync(() => setIsEditing(!isEditing));
              textareaRef.current?.focus();
            }}
          >
            {isEditing ? <Check aria-hidden="true" /> : <Pencil aria-hidden="true" />}
            {isEditing ? "Done" : "Edit"}
          </Button>
          {!isMobile && (
            <Button variant="outline" className="h-11 border px-3.5" onClick={print}>
              <Printer aria-hidden="true" />
              <span data-part="label">Print or PDF</span>
            </Button>
          )}
          <Button className="h-11" onClick={sharesFirst ? share : copy}>
            {sharesFirst && !isCopied ? <Share2 aria-hidden="true" /> : copyIcon}
            {isCopied ? "Copied" : sharesFirst ? "Share" : "Copy"}
          </Button>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" className="size-11" aria-label={`More actions for this ${name.toLowerCase()}`}>
                <MoreHorizontal aria-hidden="true" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent
              align="end"
              onCloseAutoFocus={(event) => {
                if (!deletingRef.current) return;
                // The button goes away with the report, so the page moves the focus.
                event.preventDefault();
                onDelete();
              }}
            >
              {isMobile && (
                <DropdownMenuItem onClick={print}>
                  <Printer className="mr-2 size-4" />
                  Print or PDF
                </DropdownMenuItem>
              )}
              {canShare && (
                <DropdownMenuItem onClick={sharesFirst ? copy : share}>
                  {sharesFirst ? <Copy className="mr-2 size-4" /> : <Share2 className="mr-2 size-4" />}
                  {sharesFirst ? "Copy" : "Share"}
                </DropdownMenuItem>
              )}
              <DropdownMenuItem onClick={() => download(text, report.weekLabel, "txt")}>
                <Download className="mr-2 size-4" />
                Download as text
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => download(text, report.weekLabel, "md")}>
                <Download className="mr-2 size-4" />
                Download as Markdown
              </DropdownMenuItem>
              <DropdownMenuItem
                variant="destructive"
                onClick={() => {
                  savePending();
                  deletingRef.current = true;
                }}
              >
                <Trash2 className="mr-2 size-4" />
                Delete this report
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>
      <p role="status" className="sr-only">
        {isCopied && "Copied"}
      </p>

      {isEditing ? (
        <Textarea
          ref={textareaRef}
          data-slot="report-editor"
          aria-label={`Edit ${name.toLowerCase()}`}
          value={text}
          rows={Math.min(28, Math.max(8, text.split("\n").length + 1))}
          onChange={(e) => handleText(e.target.value)}
          onBlur={savePending}
        />
      ) : (
        <div data-slot="report-text">
          <ReportText text={text} />
        </div>
      )}

      {/* A direct child of <body>, mounted only while printing. The templated
          header is the only title, so the generated one is left out. */}
      {isPrinting &&
        createPortal(
          <div className="summary-print-portal hidden">
            <ReportPrintDocument meta={printMeta} summary={stripReportTitleBlock(text)} />
          </div>,
          document.body
        )}
    </>
  );
};
