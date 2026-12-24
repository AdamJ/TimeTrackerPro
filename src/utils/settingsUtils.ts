// What the Settings page works out for itself: projects under their clients,
// and the dates and files of a download.
import type { Client, DayRecord, Project } from "@/contexts/TimeTrackingContext";
import { parseLocalDate, toLocalDateString } from "@/utils/initiativeUtils";

export interface ClientGroup {
  name: string;
  /** Missing when a project names a client that isn't in the list. */
  client?: Client;
  projects: Project[];
}

/** Active projects under their client. Clients without projects are listed too, unless archived. */
export function groupProjectsByClient(projects: Project[], clients: Client[]): ClientGroup[] {
  const active = projects.filter((project) => !project.archived);
  const groups: ClientGroup[] = clients
    .map((client) => ({
      name: client.name,
      client,
      projects: active.filter((project) => project.client === client.name),
    }))
    .filter((group) => !group.client.archived || group.projects.length > 0);
  for (const project of active) {
    if (groups.some((group) => group.name === project.client)) continue;
    groups.push({ name: project.client, projects: active.filter((p) => p.client === project.client) });
  }
  return groups;
}

export const plural = (count: number, noun: string): string => `${count} ${noun}${count === 1 ? "" : "s"}`;

/** The website as a link, or undefined for anything but http and https. */
export function getSafeUrl(website?: string): string | undefined {
  if (!website) return undefined;
  try {
    const { protocol, href } = new URL(website);
    return protocol === "https:" || protocol === "http:" ? href : undefined;
  } catch {
    return undefined;
  }
}

export type DownloadPeriod = "all" | "this_month" | "last_month" | "this_year" | "custom";

export const DOWNLOAD_PERIODS: { value: DownloadPeriod; label: string }[] = [
  { value: "all", label: "All dates" },
  { value: "this_month", label: "This month" },
  { value: "last_month", label: "Last month" },
  { value: "this_year", label: "This year" },
  { value: "custom", label: "Custom dates" },
];

export interface DateSpan {
  start: Date;
  /** The last moment of the last day. */
  end: Date;
}

const endOfDay = (year: number, month: number, day: number): Date => new Date(year, month, day, 23, 59, 59, 999);

/** The period in local time, or null for all dates. */
export function getDownloadSpan(
  period: DownloadPeriod,
  custom: { from: string; to: string },
  now: Date = new Date()
): DateSpan | null {
  const year = now.getFullYear();
  const month = now.getMonth();
  switch (period) {
    case "all":
      return null;
    case "this_month":
      return { start: new Date(year, month, 1), end: endOfDay(year, month + 1, 0) };
    case "last_month":
      return { start: new Date(year, month - 1, 1), end: endOfDay(year, month, 0) };
    case "this_year":
      return { start: new Date(year, 0, 1), end: endOfDay(year, 11, 31) };
    case "custom": {
      const last = parseLocalDate(custom.to);
      return {
        start: parseLocalDate(custom.from),
        end: endOfDay(last.getFullYear(), last.getMonth(), last.getDate()),
      };
    }
  }
}

export function getDaysInSpan(days: DayRecord[], span: DateSpan | null): DayRecord[] {
  if (!span) return days;
  return days.filter((day) => {
    const start = new Date(day.startTime);
    return start >= span.start && start <= span.end;
  });
}

/** Everyone with projects or tracked time, so time under a former name can still be invoiced. */
export function getInvoiceClients(projects: Project[], days: DayRecord[]): string[] {
  const names = [
    ...projects.map((project) => project.client),
    ...days.flatMap((day) => day.tasks.map((task) => task.client)),
  ];
  return [...new Set(names.filter((name): name is string => Boolean(name)))].sort((a, b) => a.localeCompare(b));
}

export type DownloadFormat = "csv" | "json" | "invoice";

export function getDownloadName(format: DownloadFormat, span: DateSpan | null, client: string): string {
  const dates = span ? `_${toLocalDateString(span.start)}_to_${toLocalDateString(span.end)}` : "";
  if (format === "invoice") return `invoice_${client.replace(/[\s/\\:]+/g, "_")}${dates}.json`;
  return `timetracker_export${dates}.${format}`;
}

export function downloadFile(content: string, name: string, type: string): void {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

/** Whether another project or client, archived ones included, already goes by this name. */
export function isNameTaken(items: { id: string; name: string }[], name: string, ownId?: string): boolean {
  const wanted = name.trim().toLowerCase();
  return items.some((item) => item.id !== ownId && item.name.trim().toLowerCase() === wanted);
}
