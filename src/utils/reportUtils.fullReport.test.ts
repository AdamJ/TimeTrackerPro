// src/utils/reportUtils.fullReport.test.ts
import { describe, it, expect } from "vitest";
import type { Initiative, PlannedTask, Project } from "@/contexts/TimeTrackingContext";
import {
  ArchivedDay,
  WeekGroup,
  FullReport,
  buildFullReportMarkdown,
  buildFullReportPrompt,
  getFullReportSystemPrompt,
  getProjectHours,
  getReportContextHelp,
  getToneSystemPrompt,
  getWeekInitiatives,
  isReportContextId,
  parseFullReport,
  stripReportTitleBlock,
  REPORT_CONTEXTS,
  REPORT_NOTES_MAX_LENGTH,
} from "@/utils/reportUtils";

const HOUR = 3600000;

function makeWeek(tasks: { project?: string; category?: string; duration: number; title?: string }[]): WeekGroup {
  const day: ArchivedDay = {
    id: "d1",
    date: "Mon Jan 12 2026",
    startTime: "2026-01-12T09:00:00.000Z",
    endTime: "2026-01-12T17:00:00.000Z",
    totalDuration: tasks.reduce((s, t) => s + t.duration, 0),
    tasks: tasks.map((t, i) => ({
      id: `t${i}`,
      title: t.title ?? `Task ${i}`,
      startTime: "2026-01-12T09:00:00.000Z",
      endTime: "2026-01-12T10:00:00.000Z",
      duration: t.duration,
      project: t.project,
      category: t.category,
    })),
  };
  return {
    weekStart: new Date(2026, 0, 11),
    weekEnd: new Date(2026, 0, 17, 23, 59, 59),
    label: "Jan 11 – Jan 17, 2026",
    days: [day],
    totalDuration: day.totalDuration,
    projects: [...new Set(tasks.map(t => t.project).filter((p): p is string => !!p))],
  };
}

const report: FullReport = {
  overview: "Shipped the bid package.",
  whatWasDone: [
    { initiative: "Tower", items: ["Finished takeoff", " "] },
    { initiative: "Empty", items: [] },
  ],
  strategicInsights: ["Prefab saves a week"],
  challenges: [],
  upNext: ["Submit RFI"],
  notes: "",
};

describe("Full Report context", () => {
  it("names the selected context in the system prompt", () => {
    expect(getFullReportSystemPrompt("construction")).toContain("construction management");
    expect(getToneSystemPrompt("report", "software")).toContain("software development");
  });

  it("keeps the other tones unchanged", () => {
    expect(getToneSystemPrompt("standup")).toContain("3 to 5 sentences");
  });

  it("validates context ids", () => {
    expect(isReportContextId("design")).toBe(true);
    expect(isReportContextId("nope")).toBe(false);
    expect(isReportContextId(undefined)).toBe(false);
  });

  it("gives every context user-facing help that explains the Full Report link", () => {
    for (const ctx of REPORT_CONTEXTS) {
      expect(ctx.help).toMatch(/Full Report/);
      expect(getReportContextHelp(ctx.id)).toBe(ctx.help);
    }
  });
});

describe("buildFullReportPrompt", () => {
  it("appends trimmed notes after the tracked work", () => {
    const { userMessage } = buildFullReportPrompt(makeWeek([{ project: "Tower", duration: HOUR }]), "general", "  Waiting on permits  ");
    expect(userMessage).toContain("[Tower]");
    expect(userMessage).toMatch(/Author's notes[^\n]*\nWaiting on permits$/);
  });

  it("omits the notes block when there are none and caps long notes", () => {
    const week = makeWeek([{ duration: HOUR }]);
    expect(buildFullReportPrompt(week, "general", "   ").userMessage).not.toContain("Author's notes");
    const long = "x".repeat(REPORT_NOTES_MAX_LENGTH + 50);
    const { userMessage } = buildFullReportPrompt(week, "general", long);
    expect(userMessage).toContain("x".repeat(REPORT_NOTES_MAX_LENGTH));
    expect(userMessage).not.toContain("x".repeat(REPORT_NOTES_MAX_LENGTH + 1));
  });
});

describe("parseFullReport", () => {
  it("accepts JSON matching the schema", () => {
    expect(parseFullReport(JSON.stringify(report))).toEqual(report);
  });

  it("rejects malformed or incomplete JSON", () => {
    expect(parseFullReport("not json")).toBeNull();
    expect(parseFullReport(JSON.stringify({ overview: "x" }))).toBeNull();
  });
});

describe("getProjectHours", () => {
  it("totals work time per project, skips excluded categories, largest first", () => {
    const week = makeWeek([
      { project: "Tower", duration: HOUR },
      { project: "Bridge", duration: 3 * HOUR },
      { project: "Tower", duration: HOUR },
      { duration: HOUR / 2 },
      { project: "Tower", category: "Lunch", duration: HOUR },
    ]);
    expect(getProjectHours(week)).toEqual([
      { project: "Bridge", duration: 3 * HOUR },
      { project: "Tower", duration: 2 * HOUR },
      { project: "No project", duration: HOUR / 2 },
    ]);
  });
});

describe("buildFullReportMarkdown", () => {
  const week = makeWeek([
    { project: "Tower", duration: 2 * HOUR },
    { project: "Bridge", duration: HOUR },
  ]);

  it("renders the header, locally computed hours, and only non-empty sections", () => {
    const md = buildFullReportMarkdown(report, week, {
      project: "",
      weekLabel: week.label,
      author: "Adam Jolicoeur, Lead Product Designer",
    });
    expect(md).toContain("# Weekly report");
    expect(md).toContain("**Jan 11 – Jan 17, 2026** · Adam Jolicoeur, Lead Product Designer");
    expect(md).toContain("## Time by project\n\n- Tower: 2h\n- Bridge: 1h\n- **Total: 3h**");
    expect(md).toContain("### Tower\n\n- Finished takeoff\n");
    expect(md).not.toContain("### Empty");
    expect(md).toContain("## Strategic insights");
    expect(md).toContain("## Up next\n\n- Submit RFI");
    expect(md).not.toContain("## Challenges");
    expect(md).not.toContain("## Notes and callouts");
  });

  it("titles the report with the selected project", () => {
    const md = buildFullReportMarkdown(report, week, { project: "Tower", weekLabel: week.label, author: "" });
    expect(md.startsWith("# Tower weekly report\n\n**Jan 11 – Jan 17, 2026**\n")).toBe(true);
  });
});

describe("stripReportTitleBlock", () => {
  const week = makeWeek([{ project: "Tower", duration: HOUR }]);

  it("removes the generated title and period/author block", () => {
    const md = buildFullReportMarkdown(report, week, {
      project: "Tower",
      weekLabel: week.label,
      author: "Adam Jolicoeur, Lead Product Designer",
    });
    const body = stripReportTitleBlock(md);
    expect(body.startsWith("## Overview")).toBe(true);
    expect(body).not.toContain("Tower weekly report");
    expect(body).not.toContain("Adam Jolicoeur, Lead Product Designer");
  });

  it("removes the title alone when there is no meta line", () => {
    expect(stripReportTitleBlock("# Weekly report\n\n## Overview\n\nHi\n")).toBe(
      "## Overview\n\nHi\n"
    );
  });

  it("leaves free-form markdown and deeper headings untouched", () => {
    const freeform = "Great week!\n\n- Shipped it\n";
    expect(stripReportTitleBlock(freeform)).toBe(freeform);
    const h2 = "## Notes\n\nstuff\n";
    expect(stripReportTitleBlock(h2)).toBe(h2);
  });

  it("keeps an unrelated bold paragraph after the title", () => {
    const md = "# My title\n\n**Bold note** is not a meta line\n";
    expect(stripReportTitleBlock(md)).toBe("**Bold note** is not a meta line\n");
  });
});

describe("Full Report initiatives", () => {
  const projects: Project[] = [{ id: "p1", name: "Tower", client: "Acme" }];
  const initiatives: Initiative[] = [
    {
      id: "i1", projectId: "p1", name: "Bid package", goal: "", status: "in_progress",
      deadlineType: "quarter", deadlineQuarter: 1, deadlineYear: 2026,
      createdAt: "2026-01-01T00:00:00.000Z", updatedAt: "2026-01-01T00:00:00.000Z",
    },
  ];
  const board = (overrides: Partial<PlannedTask> & { id: string; title: string }): PlannedTask => ({
    status: "todo", priority: 0, timeEntries: [], timeSpent: 0,
    createdAt: "2026-01-01T00:00:00.000Z", updatedAt: "2026-01-01T00:00:00.000Z", ...overrides,
  });
  // makeWeek gives timed tasks ids t0, t1, ...
  const week = makeWeek([
    { project: "Tower", duration: 2 * HOUR, title: "Takeoff" },
    { project: "Tower", duration: 1 * HOUR, title: "Pricing" },
    { project: "Tower", duration: 1 * HOUR, title: "Lunch", category: "lunch" },
    { project: "Tower", duration: 1 * HOUR, title: "Loose" },
  ]);
  const plannedTasks = [
    board({ id: "a", title: "Takeoff", status: "done", initiativeId: "i1", timeEntries: [{ taskId: "t0", duration: 0, date: "2026-01-12" }] }),
    board({ id: "b", title: "Pricing", status: "in_progress", initiativeId: "i1", timeEntries: [{ taskId: "t1", duration: 0, date: "2026-01-12" }, { taskId: "t2", duration: 0, date: "2026-01-12" }] }),
    board({ id: "c", title: "Gone", initiativeId: "deleted", timeEntries: [{ taskId: "t3", duration: 0, date: "2026-01-12" }] }),
  ];

  it("collects initiatives with linked time in the week, skipping breaks and deleted initiatives", () => {
    expect(getWeekInitiatives(week, plannedTasks, initiatives, projects)).toEqual([{
      name: "Bid package",
      project: "Tower",
      status: "In progress",
      deadline: "Q1 2026",
      duration: 3 * HOUR,
      tasks: [{ title: "Takeoff", status: "Done" }, { title: "Pricing", status: "In Progress" }],
    }]);
  });

  it("is empty when nothing is linked", () => {
    expect(getWeekInitiatives(week, [], initiatives, projects)).toEqual([]);
  });

  it("adds the initiatives to the prompt and asks the model to group by them", () => {
    const items = getWeekInitiatives(week, plannedTasks, initiatives, projects);
    const { system, userMessage } = buildFullReportPrompt(week, "general", "", undefined, items);
    expect(system).toMatch(/group work that belongs to one of them under that initiative's exact name/);
    expect(userMessage).toContain("- Bid package [Tower]: In progress, deadline Q1 2026");
    expect(userMessage).toContain("  - Pricing (In Progress)");
    expect(buildFullReportPrompt(week, "general", "").userMessage).not.toContain("Planning initiatives");
  });

  it("adds a Time by initiative section to the Markdown", () => {
    const items = getWeekInitiatives(week, plannedTasks, initiatives, projects);
    const md = buildFullReportMarkdown(report, week, { project: "", weekLabel: week.label, author: "" }, items);
    expect(md).toContain("## Time by initiative\n\n- Bid package (Tower): 3h · In progress, due Q1 2026");
    expect(buildFullReportMarkdown(report, week, { project: "", weekLabel: week.label, author: "" })).not.toContain("Time by initiative");
  });
});
