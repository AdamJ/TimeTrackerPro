// src/components/SummaryOutput.tsx
// Output panel for the /report page: Edit/Preview toggle, editable textarea,
// markdown preview, and export row (copy, download .txt, print/PDF).

import { useEffect, useState } from "react";
import { createPortal, flushSync } from "react-dom";
import {
	ReloadIcon,
	ClipboardCopyIcon,
	CheckIcon,
} from "@radix-ui/react-icons";
import { Download, Printer, Share2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { MarkdownDisplay } from "@/components/MarkdownDisplay";
import { ReportPrintDocument, ReportPrintMeta } from "@/components/ReportPrintDocument";
import { stripReportTitleBlock } from "@/utils/reportUtils";

// ---------------------------------------------------------------------------
// Props
// ---------------------------------------------------------------------------

interface SummaryOutputProps {
	summary: string;
	weekLabel: string;
	onUpdate: (v: string) => void;
	onRegenerate: () => void;
	/** Initial view; the Full Report opens in Preview since it is long. */
	defaultMode?: "edit" | "preview";
	/** Standard header for the print document (title, client, period, author, role). */
	printMeta?: ReportPrintMeta | null;
}

// ---------------------------------------------------------------------------
// CopyButton — uses the native share sheet when available, falling back to
// clipboard copy on desktop browsers or browsers without Web Share support.
// ---------------------------------------------------------------------------

function CopyButton({ text, title }: { text: string; title: string }) {
	const [copied, setCopied] = useState(false);
	const canShare = typeof navigator !== "undefined" && typeof navigator.share === "function";

	function handleCopy() {
		navigator.clipboard.writeText(text).then(() => {
			setCopied(true);
			setTimeout(() => setCopied(false), 2000);
		}).catch(() => {
			// clipboard unavailable — leave button in default state
		});
	}

	function handleShare() {
		navigator.share({ title, text }).catch((error: unknown) => {
			// User-cancelled shares throw AbortError — not an actual failure
			const name = error && typeof error === "object" ? (error as { name?: string }).name : undefined;
			if (name === "AbortError") return;
			handleCopy();
		});
	}

	if (canShare) {
		return (
			<Button
				variant="outline"
				size="sm"
				onClick={handleShare}
				className="gap-1.5"
			>
				<Share2 className="h-3.5 w-3.5" />
				Share
			</Button>
		);
	}

	return (
		<Button
			variant="outline"
			size="sm"
			onClick={handleCopy}
			className="gap-1.5 transition-all"
		>
			{copied ? (
				<>
					<CheckIcon className="h-3.5 w-3.5 text-chart-2" />
					<span className="text-chart-2">Copied</span>
				</>
			) : (
				<>
					<ClipboardCopyIcon className="h-3.5 w-3.5" />
					Copy
				</>
			)}
		</Button>
	);
}

// ---------------------------------------------------------------------------
// Download helper
// ---------------------------------------------------------------------------

function slugifyLabel(label: string): string {
	return label
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, "-")
		.replace(/^-|-$/g, "");
}

function downloadSummary(text: string, weekLabel: string, extension: "txt" | "md"): void {
	const blob = new Blob([text], { type: extension === "md" ? "text/markdown" : "text/plain" });
	const url = URL.createObjectURL(blob);
	const a = document.createElement("a");
	a.href = url;
	a.download = `summary-${slugifyLabel(weekLabel)}.${extension}`;
	document.body.appendChild(a);
	a.click();
	document.body.removeChild(a);
	URL.revokeObjectURL(url);
}

// ---------------------------------------------------------------------------
// Print helpers
// ---------------------------------------------------------------------------

// Puts the page into print mode synchronously so the print portal (see
// SummaryOutput) is in the DOM when the print dialog snapshots the page: the
// body class makes public/print.css hide everything but the report. Also
// names the printout through document.title, which browsers use as the PDF
// filename. Cleanup runs on afterprint.
function beginPrintMode(
	setPrinting: (printing: boolean) => void,
	documentTitle?: string
): void {
	if (document.body.classList.contains("print-summary-mode")) return;
	flushSync(() => setPrinting(true));
	document.body.classList.add("print-summary-mode");
	const previousTitle = document.title;
	if (documentTitle) document.title = documentTitle;
	const cleanup = () => {
		document.body.classList.remove("print-summary-mode");
		document.title = previousTitle;
		window.removeEventListener("afterprint", cleanup);
		setPrinting(false);
	};
	window.addEventListener("afterprint", cleanup);
}

function buildPrintDocumentTitle(meta?: ReportPrintMeta | null): string | undefined {
	if (!meta) return undefined;
	return [meta.title, meta.client, meta.period].filter(Boolean).join(" — ");
}

// ---------------------------------------------------------------------------
// SummaryOutput
// ---------------------------------------------------------------------------

export default function SummaryOutput({
	summary,
	weekLabel,
	onUpdate,
	onRegenerate,
	defaultMode = "edit",
	printMeta,
}: SummaryOutputProps) {
	const [mode, setMode] = useState<"edit" | "preview">(defaultMode);
	const [printing, setPrinting] = useState(false);

	// Browser print shortcuts (Cmd/Ctrl+P) and the sidebar's print button go
	// through the same templated report instead of printing the whole page.
	useEffect(() => {
		const handleBeforePrint = () => {
			beginPrintMode(setPrinting, buildPrintDocumentTitle(printMeta));
		};
		window.addEventListener("beforeprint", handleBeforePrint);
		return () => window.removeEventListener("beforeprint", handleBeforePrint);
	}, [printMeta]);

	return (
		<div className="space-y-2 animate-slideUpAndFade">
			{/* Header row */}
			<div className="flex items-center justify-between">
				<Label className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
					Summary
				</Label>
				<div className="flex items-center gap-1">
					{/* Edit / Preview toggle */}
					<div className="flex items-center rounded-md border overflow-hidden">
						<Button
							variant={mode === "edit" ? "secondary" : "ghost"}
							size="sm"
							className="rounded-none h-7 px-2.5 text-xs"
							onClick={() => setMode("edit")}
							aria-pressed={mode === "edit"}
						>
							Edit
						</Button>
						<Button
							variant={mode === "preview" ? "secondary" : "ghost"}
							size="sm"
							className="rounded-none h-7 px-2.5 text-xs border-l"
							onClick={() => setMode("preview")}
							aria-pressed={mode === "preview"}
						>
							Preview
						</Button>
					</div>
					<Button
						variant="ghost"
						size="sm"
						onClick={onRegenerate}
						className="gap-1.5 text-xs text-muted-foreground hover:text-foreground h-7 px-2"
					>
						<ReloadIcon className="h-3 w-3" />
						Regenerate
					</Button>
				</div>
			</div>

			{/* Print target: a direct child of <body>, mounted only while printing
			    (the Print / PDF button or a browser print shortcut; public/print.css
			    hides everything else). With printMeta it renders the templated report
			    document — standard header plus the report body, with the generated
			    title block stripped so the header is the only title. Because it is in
			    normal flow a multi-page Full Report paginates instead of clipping. */}
			{printing &&
				createPortal(
					<div className="summary-print-portal hidden">
						{printMeta ? (
							<ReportPrintDocument
								meta={printMeta}
								summary={stripReportTitleBlock(summary)}
							/>
						) : (
							<MarkdownDisplay content={summary} className="summary-print-markdown" />
						)}
					</div>,
					document.body
				)}

			{/* Content area */}
			<div>
				{mode === "edit" ? (
					<Textarea
						value={summary}
						onChange={e => onUpdate(e.target.value)}
						rows={Math.min(24, Math.max(6, summary.split("\n").length + 1))}
						className="min-h-[160px] text-sm resize-none leading-relaxed focus-visible:ring-1 bg-muted/20"
						aria-label="Generated weekly summary — editable before exporting"
					/>
				) : (
					<div className="min-h-[160px] rounded-md border bg-muted/20 px-3 py-2">
						<MarkdownDisplay content={summary} />
					</div>
				)}
			</div>

			{/* Export row */}
			<div className="flex items-center gap-1.5 flex-wrap">
				<CopyButton text={summary} title={`Summary — ${weekLabel}`} />
				<Button
					variant="outline"
					size="sm"
					className="gap-1.5"
					onClick={() => downloadSummary(summary, weekLabel, "txt")}
					aria-label="Download summary as text file"
				>
					<Download className="h-3.5 w-3.5" />
					Download .txt
				</Button>
				<Button
					variant="outline"
					size="sm"
					className="gap-1.5"
					onClick={() => downloadSummary(summary, weekLabel, "md")}
					aria-label="Download summary as Markdown file"
				>
					<Download className="h-3.5 w-3.5" />
					Download .md
				</Button>
				<Button
					variant="outline"
					size="sm"
					className="gap-1.5"
					onClick={() => {
						beginPrintMode(setPrinting, buildPrintDocumentTitle(printMeta));
						window.print();
					}}
					aria-label="Print or save as PDF"
				>
					<Printer className="h-3.5 w-3.5" />
					Print / PDF
				</Button>
			</div>

			<p className="text-xs text-muted-foreground">
				Edit before exporting. Changes are auto-saved.
			</p>
		</div>
	);
}
