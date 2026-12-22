// src/utils/reportUtils.ts
// Utility functions for the /report route in Timetraked.
// Data is sourced via the TimeTrackingContext (which handles both localStorage
// and Supabase depending on auth state).

import { z } from "zod";
import { DayRecord, TodoItem } from '@/contexts/TimeTrackingContext';
import type { Initiative, PlannedTask, Project } from "@/contexts/TimeTrackingContext";
import { INITIATIVE_STATUS_LABELS, resolveInitiativeDeadline } from "@/utils/initiativeUtils";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface Task {
  id: string;
  title: string;
  description?: string;
  startTime: string;
  endTime: string;
  duration: number; // milliseconds
  project?: string;
  client?: string;
  category?: string;
}

export interface ArchivedDay {
  id: string;
  date: string; // e.g. "Thu Jan 15 2026"
  startTime: string;
  endTime: string;
  totalDuration: number; // milliseconds
  tasks: Task[];
}

export interface WeekGroup {
  weekStart: Date; // Sunday
  weekEnd: Date; // Saturday
  label: string; // e.g. "Jan 11 – Jan 17, 2026"
  days: ArchivedDay[];
  totalDuration: number;
  projects: string[];
}

export type ReportTone = 'standup' | 'client' | 'retrospective' | 'report';

// ---------------------------------------------------------------------------
// Conversion from context DayRecord[] to ArchivedDay[]
// ---------------------------------------------------------------------------

/**
 * Converts DayRecord[] from TimeTrackingContext (where dates are Date objects)
 * to the ArchivedDay[] format used by report utilities (where dates are strings).
 * This is the correct data source for Report.tsx — it works for both guest
 * (localStorage) and authenticated (Supabase) users.
 */
export function dayRecordsToArchivedDays(records: DayRecord[]): ArchivedDay[] {
  return records.map(day => ({
    id: day.id,
    date: day.date,
    startTime: day.startTime.toISOString(),
    endTime: day.endTime.toISOString(),
    totalDuration: day.totalDuration,
    tasks: day.tasks.map(t => ({
      id: t.id,
      title: t.title,
      description: t.description,
      startTime: t.startTime.toISOString(),
      endTime: t.endTime?.toISOString() ?? '',
      duration: t.duration ?? 0,
      project: t.project,
      client: t.client,
      category: t.category
    }))
  }));
}

// ---------------------------------------------------------------------------
// Week boundaries
// ---------------------------------------------------------------------------

/** Returns the Sunday at or before the given date, at midnight local time. */
export function getWeekStart(date: Date): Date {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() - d.getDay()); // rewind to Sunday
  return d;
}

/** Returns the Saturday at or after the given date, at end-of-day local time. */
export function getWeekEnd(weekStart: Date): Date {
  const d = new Date(weekStart);
  d.setDate(d.getDate() + 6);
  d.setHours(23, 59, 59, 999);
  return d;
}

/** Stable ISO string key for a week: "2026-01-11" (the Sunday). */
export function weekKey(weekStart: Date): string {
  return weekStart.toISOString().slice(0, 10);
}

// ---------------------------------------------------------------------------
// Grouping
// ---------------------------------------------------------------------------

/**
 * Groups all archived days into calendar weeks (Sun–Sat).
 * Returns weeks sorted most-recent-first.
 */
export function groupByCalendarWeek(days: ArchivedDay[]): WeekGroup[] {
  const map = new Map<string, WeekGroup>();

  // Track unique projects per week with a Set to avoid O(n²) Array.includes
  const projectSets = new Map<string, Set<string>>();

  for (const day of days) {
    const dayDate = new Date(day.date);
    if (isNaN(dayDate.getTime())) continue;

    const ws = getWeekStart(dayDate);
    const key = weekKey(ws);

    if (!map.has(key)) {
      const we = getWeekEnd(ws);
      map.set(key, {
        weekStart: ws,
        weekEnd: we,
        label: formatWeekLabel(ws, we),
        days: [],
        totalDuration: 0,
        projects: []
      });
      projectSets.set(key, new Set());
    }

    const group = map.get(key)!;
    const projectSet = projectSets.get(key)!;
    group.days.push(day);
    group.totalDuration += day.totalDuration;

    for (const task of day.tasks) {
      if (task.project) projectSet.add(task.project);
    }
  }

  // Materialise unique project lists from sets
  for (const [key, group] of map) {
    group.projects = Array.from(projectSets.get(key) ?? []);
  }

  // Sort days within each week chronologically
  for (const group of map.values()) {
    group.days.sort(
      (a, b) => new Date(a.date).getTime() - new Date(b.date).getTime()
    );
  }

  // Return weeks most-recent-first
  return Array.from(map.values()).sort(
    (a, b) => b.weekStart.getTime() - a.weekStart.getTime()
  );
}

/**
 * Filters archived days to a custom date range (inclusive) and wraps
 * them in a single WeekGroup-shaped object for consistent downstream handling.
 */
export function groupByDateRange(
  days: ArchivedDay[],
  from: Date,
  to: Date
): WeekGroup {
  const fromMs = new Date(from).setHours(0, 0, 0, 0);
  const toMs = new Date(to).setHours(23, 59, 59, 999);

  const filtered = days.filter(day => {
    const t = new Date(day.date).getTime();
    return t >= fromMs && t <= toMs;
  });

  filtered.sort(
    (a, b) => new Date(a.date).getTime() - new Date(b.date).getTime()
  );

  const projectSet = new Set<string>();
  let totalDuration = 0;

  for (const day of filtered) {
    totalDuration += day.totalDuration;
    for (const task of day.tasks) {
      if (task.project) projectSet.add(task.project);
    }
  }

  const projects = Array.from(projectSet);

  return {
    weekStart: new Date(from),
    weekEnd: new Date(to),
    label: formatWeekLabel(new Date(from), new Date(to)),
    days: filtered,
    totalDuration,
    projects
  };
}

// ---------------------------------------------------------------------------
// Formatting helpers
// ---------------------------------------------------------------------------

const SHORT_MONTH = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec'
];

function formatWeekLabel(start: Date, end: Date): string {
  const startStr = `${SHORT_MONTH[start.getMonth()]} ${start.getDate()}`;
  const endStr =
    start.getFullYear() === end.getFullYear()
      ? `${SHORT_MONTH[end.getMonth()]} ${end.getDate()}, ${end.getFullYear()}`
      : `${SHORT_MONTH[end.getMonth()]} ${end.getDate()}, ${end.getFullYear()}`;
  return `${startStr} – ${endStr}`;
}

/** Converts milliseconds to a human-readable "Xh Ym" string. */
export function formatDuration(ms: number): string {
  const totalMinutes = Math.round(Math.max(0, ms) / 60000);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  if (hours === 0) return `${minutes}m`;
  if (minutes === 0) return `${hours}h`;
  return `${hours}h ${minutes}m`;
}

/** Short day label: "Mon Jan 15" */
function formatDayLabel(dateStr: string): string {
  const d = new Date(dateStr);
  const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  return `${days[d.getDay()]} ${SHORT_MONTH[d.getMonth()]} ${d.getDate()}`;
}

// Categories to exclude from the summary prompt (non-work noise)
export const EXCLUDED_CATEGORIES = new Set([
  'break-time',
  'break',
  'lunch',
  'personal',
  'admin'
]);

// ---------------------------------------------------------------------------
// Prompt serialization
// ---------------------------------------------------------------------------

/**
 * Serializes a WeekGroup into a lean, human-readable string suitable
 * for inclusion in the Anthropic API prompt. Strips IDs, timestamps,
 * and non-work tasks. Preserves the narrative content of descriptions.
 *
 * Optionally appends a section listing todos completed during the week.
 */
export function serializeWeekForPrompt(week: WeekGroup, todos?: TodoItem[]): string {
  const lines: string[] = [`Week of ${week.label}`, ''];

  for (const day of week.days) {
    const workTasks = day.tasks.filter(
      t => !EXCLUDED_CATEGORIES.has(t.category?.toLowerCase() ?? '')
    );
    if (workTasks.length === 0) continue;

    const dayHours = formatDuration(
      workTasks.reduce((sum, t) => sum + t.duration, 0)
    );
    lines.push(`${formatDayLabel(day.date)} (${dayHours})`);

    for (const task of workTasks) {
      const project = task.project ? ` [${task.project}]` : '';
      const desc = task.description?.trim();
      const taskHours = formatDuration(task.duration);
      if (desc) {
        lines.push(`- ${task.title}${project} (${taskHours}): ${desc}`);
      } else {
        lines.push(`- ${task.title}${project} (${taskHours})`);
      }
    }

    lines.push('');
  }

  // Append completed todos that fall within this week's date range
  if (todos && todos.length > 0) {
    const weekStartMs = week.weekStart.getTime();
    const weekEndMs = week.weekEnd.getTime();
    const completedThisWeek = todos.filter((t) => {
      if (!t.completed || !t.completedAt) return false;
      const ts = new Date(t.completedAt).getTime();
      return ts >= weekStartMs && ts <= weekEndMs;
    });

    if (completedThisWeek.length > 0) {
      lines.push('Completed to-dos this week:');
      for (const item of completedThisWeek) {
        lines.push(`- ${item.text}`);
      }
      lines.push('');
    }
  }

  return lines.join('\n').trim();
}

// ---------------------------------------------------------------------------
// Prompt builder
// ---------------------------------------------------------------------------

export const TONE_INSTRUCTIONS: Record<ReportTone, string> = {
  standup:
    'Write in a concise first-person style suitable for a weekly team standup or async update. Focus on what was accomplished and any notable shifts in focus.',
  client:
    'Write in a professional first-person style suitable for sharing with a client or stakeholder. Emphasize outcomes and progress on deliverables.',
  retrospective:
    'Write in a reflective first-person style suitable for a personal weekly retrospective. Note themes, what went well, and what shifted during the week.',
  report:
    "Write a structured, executive-ready weekly report with an overview, work grouped by project, insights, challenges, and next steps."
};

/**
 * Returns the static system prompt template for a given tone.
 * Does not include week data — useful for displaying the prompt in the UI.
 */
export function getToneSystemPrompt(
  tone: ReportTone,
  context: ReportContextId = DEFAULT_REPORT_CONTEXT
): string {
  if (tone === "report") return getFullReportSystemPrompt(context);
  return `You are a professional writing assistant that creates concise weekly work summaries from time tracking data.

Your summaries are:
- 3 to 5 sentences in length
- Written in first person
- Focused on themes and key accomplishments, not a task-by-task recounting
- Natural and conversational, not bulleted or list-like
- Free of filler phrases like "this week I..." or "during the week of..."

${TONE_INSTRUCTIONS[tone]}

Omit breaks, lunch, and any purely administrative tasks. If multiple days covered the same project or theme, synthesize them into a single coherent statement rather than repeating.`;

}

/**
 * Builds the full prompt to send to the Anthropic API.
 * Returns a messages array ready for the /v1/messages endpoint.
 */
export function buildSummaryPrompt(
  week: WeekGroup,
  tone: ReportTone = 'standup',
  todos?: TodoItem[]
): { system: string; userMessage: string } {
  const system = getToneSystemPrompt(tone);

  const userMessage = `Please summarize the following work week:\n\n${serializeWeekForPrompt(week, todos)}`;

  return { system, userMessage };
}

// ---------------------------------------------------------------------------
// Week availability helpers (for UI state)
// ---------------------------------------------------------------------------

/**
 * Returns a Set of week keys (ISO date strings of Sundays) that have data.
 * Used by the week picker to highlight available weeks.
 */
export function getAvailableWeekKeys(days: ArchivedDay[]): Set<string> {
  const keys = new Set<string>();
  for (const day of days) {
    const d = new Date(day.date);
    if (!isNaN(d.getTime())) {
      keys.add(weekKey(getWeekStart(d)));
    }
  }
  return keys;
}

/**
 * Returns the most recent complete calendar week that has archived data.
 * "Complete" means the week's Saturday has already passed.
 * Falls back to the most recent week with data if none are complete.
 */
export function getMostRecentCompleteWeek(
  weeks: WeekGroup[]
): WeekGroup | null {
  if (weeks.length === 0) return null;
  const now = new Date();
  const complete = weeks.find(w => w.weekEnd < now);
  return complete ?? weeks[0];
}

/**
 * Returns a new WeekGroup containing only tasks matching the given project name.
 * Days with no matching tasks are excluded and totalDuration is recomputed.
 * Pass an empty string to return the original week unchanged.
 */
export function filterWeekByProject(week: WeekGroup, project: string): WeekGroup {
  if (!project) return week;

  const filteredDays = week.days
    .map(day => ({
      ...day,
      tasks: day.tasks.filter(t => t.project === project)
    }))
    .filter(day => day.tasks.length > 0);

  const totalDuration = filteredDays.reduce(
    (sum, day) => sum + day.tasks.reduce((s, t) => s + t.duration, 0),
    0
  );

  return {
    ...week,
    days: filteredDays,
    totalDuration,
    projects: [project]
  };
}

/**
 * Distinct non-empty client names across a week's tasks, in first-seen order.
 * Used for the print header's client line when no single project is selected.
 */
export function getWeekClientNames(week: WeekGroup): string[] {
  const seen = new Set<string>();
  for (const day of week.days) {
    for (const task of day.tasks) {
      const client = task.client?.trim();
      if (client) seen.add(client);
    }
  }
  return [...seen];
}

/**
 * The client a report is addressed to: the selected project's client when a
 * project filter is active (falling back to the week's task clients if the
 * project has none), otherwise every client found in the week's tasks.
 */
export function resolveReportClient(
  projectName: string,
  projects: Array<{ name: string; client: string }>,
  week: WeekGroup
): string {
  if (projectName) {
    const project = projects.find(p => p.name === projectName);
    if (project?.client?.trim()) return project.client.trim();
  }
  return getWeekClientNames(week).join(", ");
}

// ---------------------------------------------------------------------------
// Full Report tone
// ---------------------------------------------------------------------------
// A structured, sectioned report (adapted from the standalone Weekly Report
// Generator). Gemini returns JSON matching FULL_REPORT_RESPONSE_SCHEMA; hours
// are computed locally from the tracked time, never by the model.

export const REPORT_CONTEXTS = [
  {
    id: "general",
    label: "General",
    description: "professional knowledge work",
    help: "Professional knowledge work that doesn't fit one industry. Full Reports stay in plain, executive language with no industry-specific framing."
  },
  {
    id: "software",
    label: "Software & product",
    description: "software development and product teams",
    help: "Software development and product team work. Full Reports use product and engineering framing: shipped features, technical decisions, and outcomes."
  },
  {
    id: "construction",
    label: "Construction management",
    description: "construction management and construction technology",
    help: "Construction management and construction technology work. Full Reports use construction framing: schedules, sites, and project delivery."
  },
  {
    id: "design",
    label: "Design & creative",
    description: "design and creative work",
    help: "Design and creative work. Full Reports use design framing: creative direction, iterations, and final work."
  },
  {
    id: "consulting",
    label: "Consulting & client services",
    description: "consulting and client services",
    help: "Consulting and client services work. Full Reports use client-facing framing: engagements, recommendations, and deliverables."
  }
] as const;

export type ReportContextId = (typeof REPORT_CONTEXTS)[number]["id"];

export const DEFAULT_REPORT_CONTEXT: ReportContextId = "general";

export function isReportContextId(value: unknown): value is ReportContextId {
  return REPORT_CONTEXTS.some(c => c.id === value);
}

/** User-facing help for a report context: what it covers and how it shapes the Full Report. */
export function getReportContextHelp(context: ReportContextId): string {
  return (REPORT_CONTEXTS.find(c => c.id === context) ?? REPORT_CONTEXTS[0]).help;
}

/** Longest notes the user can add to a Full Report prompt. */
export const REPORT_NOTES_MAX_LENGTH = 4000;

export function getFullReportSystemPrompt(context: ReportContextId = DEFAULT_REPORT_CONTEXT): string {
  const ctx = REPORT_CONTEXTS.find(c => c.id === context) ?? REPORT_CONTEXTS[0];
  return `You are a professional technical writer specializing in executive-level weekly project reports for ${ctx.description}.

Transform the time tracking data and the author's notes into a structured weekly report.

Writing rules:
- Keep the tone executive, direct, and concrete. Write in first person where a subject is needed.
- Focus on progress, outcomes, and implications rather than a task-by-task or day-by-day recounting.
- Group delivered work by project, using the project names shown in brackets. Use "General" for work with no project.
- When a list of planning initiatives is given, group work that belongs to one of them under that initiative's exact name instead of its project, and mention progress toward it where the task statuses support it.
- Keep bullet items concise and in plain language.
- Do not state hours, durations, or totals; those are added to the report separately.
- Base challenges, next steps, and insights on the author's notes and the tracked work. If the input does not support them, return an empty list rather than inventing specifics.
- If the input is thin, stay conservative and do not invent specifics.
- Use an empty string for notes when there are no clear notes or callouts.

Omit breaks, lunch, and purely administrative tasks.`;
}

export function buildFullReportPrompt(
  week: WeekGroup,
  context: ReportContextId,
  notes: string,
  todos?: TodoItem[],
  initiatives: ReportInitiative[] = []
): { system: string; userMessage: string } {
  const trimmedNotes = notes.trim().slice(0, REPORT_NOTES_MAX_LENGTH);
  const parts = [
    "Write the weekly report for the following tracked work:",
    "",
    serializeWeekForPrompt(week, todos)
  ];
  if (initiatives.length > 0) {
    parts.push(
      "",
      "Planning initiatives worked on this week (name [project]: status, deadline; linked tasks worked on and their status):",
      serializeInitiativesForPrompt(initiatives)
    );
  }
  if (trimmedNotes) {
    parts.push("", "Author's notes for this week (challenges, decisions, next steps):", trimmedNotes);
  }
  return { system: getFullReportSystemPrompt(context), userMessage: parts.join("\n") };
}

export const fullReportSchema = z.object({
  overview: z.string(),
  whatWasDone: z.array(
    z.object({
      initiative: z.string(),
      items: z.array(z.string())
    })
  ),
  strategicInsights: z.array(z.string()),
  challenges: z.array(z.string()),
  upNext: z.array(z.string()),
  notes: z.string()
});

export type FullReport = z.infer<typeof fullReportSchema>;

const STRING_LIST = { type: "ARRAY", items: { type: "STRING" } };

/** Gemini `responseSchema` (OpenAPI subset) mirroring fullReportSchema. */
export const FULL_REPORT_RESPONSE_SCHEMA = {
  type: "OBJECT",
  properties: {
    overview: { type: "STRING" },
    whatWasDone: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        properties: {
          initiative: { type: "STRING" },
          items: STRING_LIST
        },
        required: ["initiative", "items"],
        propertyOrdering: ["initiative", "items"]
      }
    },
    strategicInsights: STRING_LIST,
    challenges: STRING_LIST,
    upNext: STRING_LIST,
    notes: { type: "STRING" }
  },
  required: ["overview", "whatWasDone", "strategicInsights", "challenges", "upNext", "notes"],
  propertyOrdering: ["overview", "whatWasDone", "strategicInsights", "challenges", "upNext", "notes"]
};

/** Parses and validates the model's JSON text. Returns null when invalid. */
export function parseFullReport(text: string): FullReport | null {
  try {
    const result = fullReportSchema.safeParse(JSON.parse(text));
    return result.success ? result.data : null;
  } catch {
    return null;
  }
}

/** Work hours per project (excluded categories left out), largest first. */
export function getProjectHours(week: WeekGroup): Array<{ project: string; duration: number }> {
  const totals = new Map<string, number>();
  for (const day of week.days) {
    for (const task of day.tasks) {
      if (EXCLUDED_CATEGORIES.has(task.category?.toLowerCase() ?? "")) continue;
      const project = task.project?.trim() || "No project";
      totals.set(project, (totals.get(project) ?? 0) + Math.max(0, task.duration));
    }
  }
  return [...totals.entries()]
    .map(([project, duration]) => ({ project, duration }))
    .sort((a, b) => b.duration - a.duration);
}

/** A planning initiative that had linked board-task time in the report week. */
export interface ReportInitiative {
  name: string;
  project: string;
  status: string;   // "In progress", "Done", ...
  deadline: string; // "Mar 31, 2027", "Q2 2027", or "No deadline"
  duration: number; // ms tracked on its linked tasks during the week
  tasks: Array<{ title: string; status: string }>; // linked tasks worked on that week
}

const PLANNED_STATUS_LABELS: Record<PlannedTask["status"], string> = {
  todo: "To Do",
  in_progress: "In Progress",
  blocked: "Blocked",
  done: "Done",
};

/**
 * Initiatives with time in the week, read from the week's own timed tasks:
 * timed task id → the board task whose timeEntries hold it → that task's
 * initiative. Excluded categories (breaks, lunch) don't count, and nothing
 * here is sent anywhere but the existing Full Report prompt.
 */
export function getWeekInitiatives(
  week: WeekGroup,
  plannedTasks: PlannedTask[],
  initiatives: Initiative[],
  projects: Project[]
): ReportInitiative[] {
  const boardTaskBySession = new Map<string, PlannedTask>();
  for (const pt of plannedTasks) {
    for (const entry of pt.timeEntries ?? []) boardTaskBySession.set(entry.taskId, pt);
  }
  const byInitiative = new Map<string, { duration: number; tasks: Map<string, PlannedTask> }>();
  for (const day of week.days) {
    for (const task of day.tasks) {
      if (EXCLUDED_CATEGORIES.has(task.category?.toLowerCase() ?? "")) continue;
      const boardTask = boardTaskBySession.get(task.id);
      if (!boardTask?.initiativeId) continue;
      if (!initiatives.some(i => i.id === boardTask.initiativeId)) continue;
      const entry = byInitiative.get(boardTask.initiativeId) ?? { duration: 0, tasks: new Map() };
      entry.duration += Math.max(0, task.duration);
      entry.tasks.set(boardTask.id, boardTask);
      byInitiative.set(boardTask.initiativeId, entry);
    }
  }
  return [...byInitiative.entries()]
    .map(([id, { duration, tasks }]) => {
      const initiative = initiatives.find(i => i.id === id)!;
      const deadline = resolveInitiativeDeadline(initiative);
      return {
        name: initiative.name,
        project: projects.find(p => p.id === initiative.projectId)?.name ?? "",
        status: INITIATIVE_STATUS_LABELS[initiative.status],
        deadline: initiative.deadlineType === "quarter" && initiative.deadlineQuarter && initiative.deadlineYear
          ? `Q${initiative.deadlineQuarter} ${initiative.deadlineYear}`
          : deadline
            ? deadline.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })
            : "No deadline",
        duration,
        tasks: [...tasks.values()].map(t => ({ title: t.title, status: PLANNED_STATUS_LABELS[t.status] })),
      };
    })
    .sort((a, b) => b.duration - a.duration);
}

function serializeInitiativesForPrompt(initiatives: ReportInitiative[]): string {
  return initiatives
    .map(i => {
      const header = `- ${i.name}${i.project ? ` [${i.project}]` : ""}: ${i.status}, deadline ${i.deadline}`;
      const tasks = i.tasks.map(t => `  - ${t.title} (${t.status})`);
      return [header, ...tasks].join("\n");
    })
    .join("\n");
}

export interface FullReportMeta {
  /** Selected project name, or empty for all projects */
  project: string;
  weekLabel: string;
  /** "Name, Title" (or email) of the signed-in author */
  author: string;
}

/** Renders a Full Report as Markdown: what the user edits, saves, and exports. */
export function buildFullReportMarkdown(
  report: FullReport,
  week: WeekGroup,
  meta: FullReportMeta,
  initiatives: ReportInitiative[] = []
): string {
  const lines: string[] = [];
  const list = (items: string[]) => items.filter(i => i.trim()).map(i => `- ${i.trim()}`);
  const projectHours = getProjectHours(week);
  const totalWork = projectHours.reduce((sum, p) => sum + p.duration, 0);

  lines.push(`# ${meta.project ? `${meta.project} weekly report` : "Weekly report"}`, "");
  lines.push(`**${meta.weekLabel}**${meta.author ? ` · ${meta.author}` : ""}`, "");

  if (report.overview.trim()) {
    lines.push("## Overview", "", report.overview.trim(), "");
  }

  if (projectHours.length > 0) {
    lines.push("## Time by project", "");
    for (const { project, duration } of projectHours) {
      lines.push(`- ${project}: ${formatDuration(duration)}`);
    }
    lines.push(`- **Total: ${formatDuration(totalWork)}**`, "");
  }

  if (initiatives.length > 0) {
    lines.push("## Time by initiative", "");
    for (const i of initiatives) {
      lines.push(`- ${i.name}${i.project ? ` (${i.project})` : ""}: ${formatDuration(i.duration)} · ${i.status}, due ${i.deadline}`);
    }
    lines.push("");
  }

  const groups = report.whatWasDone.filter(g => g.items.some(i => i.trim()));
  if (groups.length > 0) {
    lines.push("## What was done", "");
    for (const group of groups) {
      lines.push(`### ${group.initiative.trim() || "General"}`, "", ...list(group.items), "");
    }
  }

  const sections: Array<[string, string[]]> = [
    ["Strategic insights", report.strategicInsights],
    ["Challenges", report.challenges],
    ["Up next", report.upNext]
  ];
  for (const [title, items] of sections) {
    const rendered = list(items);
    if (rendered.length > 0) lines.push(`## ${title}`, "", ...rendered, "");
  }

  if (report.notes.trim()) {
    lines.push("## Notes and callouts", "", report.notes.trim(), "");
  }

  return lines.join("\n").trim() + "\n";
}

/**
 * Drops the leading `# Title` and `**period** · author` block that
 * buildFullReportMarkdown prepends, because the print document renders its
 * own standard header (report type, client, period, author, role). Markdown
 * that doesn't start with that generated shape — a free-form tone, or a
 * hand-written header — is returned unchanged.
 */
export function stripReportTitleBlock(markdown: string): string {
  const lines = markdown.split("\n");
  let i = 0;
  while (i < lines.length && lines[i].trim() === "") i++;
  if (i >= lines.length || !lines[i].startsWith("# ")) return markdown;

  let j = i + 1;
  while (j < lines.length && lines[j].trim() === "") j++;
  const metaLine = lines[j]?.trim() ?? "";
  const end = /^\*\*[^*]+\*\*( · [^*]+)?$/.test(metaLine) ? j + 1 : j;

  return lines.slice(end).join("\n").replace(/^\n+/, "");
}
