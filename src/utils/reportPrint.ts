import type { ReportPrintMeta } from "@/components/ReportPrintDocument";

/** Parts of the printed header that can be left out. The title always prints. */
export const PRINT_DETAILS = [
  { key: "client", label: "Client" },
  { key: "project", label: "Project" },
  { key: "period", label: "Period" },
  { key: "author", label: "Prepared by" },
  { key: "role", label: "Role" },
] as const satisfies ReadonlyArray<{ key: keyof ReportPrintMeta; label: string }>;

/** Headings that `buildFullReportMarkdown` writes. Choices about any other heading aren't stored. */
const STANDARD_SECTIONS = [
  "Overview",
  "Time by project",
  "Time by initiative",
  "What was done",
  "Strategic insights",
  "Challenges",
  "Up next",
  "Notes and callouts",
];

const STORAGE_KEY = "timetracker_report_print_left_out";
const DEFAULT_LEFT_OUT = ["client"];

/** What a section is called in the list of parts left out. */
export const sectionKey = (heading: string) => `section:${heading.toLowerCase()}`;

const STORED_KEYS = new Set<string>([...PRINT_DETAILS.map(({ key }) => key), ...STANDARD_SECTIONS.map(sectionKey)]);

/** The parts left out of the last print on this device. */
export function readLeftOut(): string[] {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "null");
    if (Array.isArray(saved)) return saved.filter((key): key is string => STORED_KEYS.has(key));
  } catch {
    // Unreadable or no storage: start from the default.
  }
  return DEFAULT_LEFT_OUT;
}

export function saveLeftOut(leftOut: string[]) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(leftOut.filter((key) => STORED_KEYS.has(key))));
  } catch {
    // The choice then lasts only while the report is open.
  }
}

/** The report cut at its `##` headings. Text above the first one has no heading. */
function splitSections(markdown: string): Array<{ heading: string | null; lines: string[] }> {
  const sections: Array<{ heading: string | null; lines: string[] }> = [{ heading: null, lines: [] }];
  let isCode = false;
  for (const line of markdown.split("\n")) {
    if (/^\s*(```|~~~)/.test(line)) isCode = !isCode;
    const [, level, text] = (!isCode && /^(#{1,2})\s+(.+?)\s*#*\s*$/.exec(line)) || [];
    // A `#` heading ends a section too, and always prints.
    if (level) sections.push({ heading: level === "##" ? text : null, lines: [] });
    sections[sections.length - 1].lines.push(line);
  }
  return sections;
}

/** The report's section headings, each once. */
export function getReportSections(markdown: string): string[] {
  const headings = new Map<string, string>();
  for (const { heading } of splitSections(markdown)) {
    if (heading && !headings.has(sectionKey(heading))) headings.set(sectionKey(heading), heading);
  }
  return [...headings.values()];
}

export function removeSections(markdown: string, leftOut: string[]): string {
  return splitSections(markdown)
    .filter(({ heading }) => !heading || !leftOut.includes(sectionKey(heading)))
    .flatMap(({ lines }) => lines)
    .join("\n");
}

export function removeDetails(meta: ReportPrintMeta, leftOut: string[]): ReportPrintMeta {
  const kept = { ...meta };
  for (const { key } of PRINT_DETAILS) if (leftOut.includes(key)) delete kept[key];
  return kept;
}
