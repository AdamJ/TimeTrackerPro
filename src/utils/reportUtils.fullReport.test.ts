// src/utils/reportUtils.fullReport.test.ts
import { describe, it, expect } from "vitest";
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
