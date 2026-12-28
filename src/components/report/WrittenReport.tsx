import React, { useCallback, useEffect, useRef, useState } from "react";
import { createPortal, flushSync } from "react-dom";
import { Check, CircleAlert, CircleCheck, Copy, Download, MoreHorizontal, Pencil, Printer, Share2, Trash2 } from "lucide-react";
import { ReportPrintDocument, type ReportPrintMeta } from "@/components/ReportPrintDocument";
import { PrintOptionsDialog } from "@/components/report/PrintOptionsDialog";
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
import { toast } from "@/hooks/use-toast";
import type { SavedReport } from "@/hooks/useReportStorage";
import { copyText, downloadFile } from "@/lib/textOutput";
import { formatClock } from "@/utils/archiveUtils";
import { getReportSections, readLeftOut, removeDetails, removeSections, saveLeftOut } from "@/utils/reportPrint";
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

const showFailedToast = (title: string) => toast({ title, description: "Please try again.", variant: "destructive" });

// Puts the page into print mode synchronously, so the report is in the DOM when
// the print dialog takes its copy. The body class makes public/print.css hide
// everything else, and document.title names the PDF. Undone on afterprint, or with
// the returned function when printing fails.
function beginPrintMode(setPrinting: (printing: boolean) => void, meta: ReportPrintMeta) {
  if (document.body.classList.contains("print-summary-mode")) return undefined;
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
  return cleanup;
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
  const openingPrintRef = useRef(false);
  const [isChoosing, setIsChoosing] = useState(false);
  const [leftOut, setLeftOut] = useState(readLeftOut);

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

  // Browser print shortcuts print the report too, not the whole page, with the
  // parts that were left out last time.
  useEffect(() => {
    const handleBeforePrint = () => {
      beginPrintMode(setIsPrinting, removeDetails(printMeta, leftOut));
    };
    window.addEventListener("beforeprint", handleBeforePrint);
    return () => window.removeEventListener("beforeprint", handleBeforePrint);
  }, [printMeta, leftOut]);
  const print = async (nextLeftOut: string[]) => {
    saveLeftOut(nextLeftOut);
    flushSync(() => {
      setLeftOut(nextLeftOut);
      setIsChoosing(false);
    });
    const endPrintMode = beginPrintMode(setIsPrinting, removeDetails(printMeta, nextLeftOut));
    try {
      // In the Mac app this is a Tauri command, so it returns a promise.
      await (window.print() as unknown);
    } catch {
      endPrintMode?.();
      showFailedToast("Couldn't open the print dialog");
    }
  };

  useEffect(() => {
    if (!isCopied) return;
    const timer = setTimeout(() => setIsCopied(false), 2000);
    return () => clearTimeout(timer);
  }, [isCopied]);
  const copy = () => {
    copyText(text)
      .then(() => setIsCopied(true))
      .catch(() => showFailedToast("Couldn't copy the report"));
  };
  const download = (extension: "txt" | "md") => {
    const type = extension === "md" ? "text/markdown" : "text/plain";
    downloadFile(text, `report-${slugify(report.weekLabel)}.${extension}`, type).catch(() =>
      showFailedToast("Couldn't save the file")
    );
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
            <Button variant="outline" className="h-11 border px-3.5" onClick={() => setIsChoosing(true)}>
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
                if (openingPrintRef.current) {
                  // Only now, so that focus can come back to the More button.
                  openingPrintRef.current = false;
                  setIsChoosing(true);
                  return;
                }
                if (!deletingRef.current) return;
                // The button goes away with the report, so the page moves the focus.
                event.preventDefault();
                onDelete();
              }}
            >
              {isMobile && (
                <DropdownMenuItem
                  onClick={() => {
                    openingPrintRef.current = true;
                  }}
                >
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
              <DropdownMenuItem onClick={() => download("txt")}>
                <Download className="mr-2 size-4" />
                Download as text
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => download("md")}>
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

      {isChoosing && (
        <PrintOptionsDialog
          open
          onClose={() => setIsChoosing(false)}
          meta={printMeta}
          sections={getReportSections(stripReportTitleBlock(text))}
          leftOut={leftOut}
          onPrint={print}
        />
      )}

      {/* A direct child of <body>, mounted only while printing. The templated
          header is the only title, so the generated one is left out. */}
      {isPrinting &&
        createPortal(
          <div className="summary-print-portal hidden">
            <ReportPrintDocument
              meta={removeDetails(printMeta, leftOut)}
              summary={removeSections(stripReportTitleBlock(text), leftOut)}
            />
          </div>,
          document.body
        )}
    </>
  );
};
