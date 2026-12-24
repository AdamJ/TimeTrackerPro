import { beforeEach, describe, expect, it } from "vitest";
import { getReportSections, readLeftOut, removeDetails, removeSections, saveLeftOut } from "@/utils/reportPrint";

const REPORT = "Intro.\n\n## Overview\n\nShipped it.\n\n## Time by project\n\n- Website: 4h\n\n### Detail\n\nMore.\n\n## Up next\n\n- Review";

describe("sections", () => {
  it("lists each heading once", () => {
    expect(getReportSections(`${REPORT}\n\n## Up next\n\n- Again`)).toEqual(["Overview", "Time by project", "Up next"]);
    expect(getReportSections("Just a paragraph.")).toEqual([]);
  });

  it("removes a section with its smaller headings, and nothing else", () => {
    expect(removeSections(REPORT, ["section:time by project"])).toBe("Intro.\n\n## Overview\n\nShipped it.\n\n## Up next\n\n- Review");
    expect(removeSections(REPORT, [])).toBe(REPORT);
  });

  it("doesn't take code for a heading, and stops at a larger heading", () => {
    const text = "## Notes\n\n```\n## not a heading\n```\n\n# Appendix\n\nKept.";
    expect(getReportSections(text)).toEqual(["Notes"]);
    expect(removeSections(text, ["section:notes"])).toBe("# Appendix\n\nKept.");
  });
});

it("removes details under the title but never the title", () => {
  const meta = { title: "Weekly Report", client: "Acme Corp", period: "Jan 11 – Jan 17, 2026" };
  expect(removeDetails(meta, ["client", "period", "title"])).toEqual({ title: "Weekly Report" });
});

describe("remembered choices", () => {
  beforeEach(() => localStorage.clear());

  it("leaves out only the client at first", () => {
    expect(readLeftOut()).toEqual(["client"]);
  });

  it("remembers an empty choice, and never stores a heading of your own", () => {
    saveLeftOut([]);
    expect(readLeftOut()).toEqual([]);
    saveLeftOut(["role", "section:up next", "section:acme launch"]);
    expect(readLeftOut()).toEqual(["role", "section:up next"]);
    expect(JSON.stringify({ ...localStorage })).not.toContain("acme");
  });

  it("falls back to the default when the stored value can't be read", () => {
    localStorage.setItem("timetracker_report_print_left_out", "{");
    expect(readLeftOut()).toEqual(["client"]);
  });
});
