import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { clearSavedReports } from "@/services/localStorageService/clearLocalData";
import {
  adoptOldRangeReports,
  getOpeningReport,
  getReportId,
  listWrittenKinds,
  renameReportProject,
  type SavedReport,
  useReportNotes,
  useReportStorage,
} from "@/hooks/useReportStorage";

const report = (text: string, weekLabel = "Jan 11 – Jan 17, 2026"): SavedReport => ({
  text,
  weekLabel,
  generatedAt: "2026-01-18T12:00:00.000Z",
});
const id = getReportId("2026-01-11", "standup");
const store = (reportId: string, entry = report("Text")) =>
  localStorage.setItem(`ttp_report_${reportId}`, JSON.stringify(entry));

beforeEach(() => localStorage.clear());
afterEach(() => vi.restoreAllMocks());

describe("useReportStorage", () => {
  it("opens reports saved by earlier versions", () => {
    store("2026-01-11_standup", report("From before"));
    const { result } = renderHook(() => useReportStorage());
    expect(result.current.get(id)?.text).toBe("From before");
  });

  it("saves, replaces, and removes a report without touching the other kinds", () => {
    const { result } = renderHook(() => useReportStorage());
    act(() => result.current.put(id, report("First")));
    act(() => result.current.put(id, report("Second")));
    act(() => result.current.put(getReportId("2026-01-11", "client"), report("Client")));
    expect(result.current.get(id)?.text).toBe("Second");
    expect(result.current.isStored(id)).toBe(true);

    act(() => result.current.remove(id));
    expect(result.current.get(id)).toBeNull();
    expect(result.current.get(getReportId("2026-01-11", "client"))?.text).toBe("Client");
  });

  it("keeps a report on the page and says so when the device is out of room", () => {
    const { result } = renderHook(() => useReportStorage());
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new DOMException("full", "QuotaExceededError");
    });
    act(() => result.current.put(id, report("Too big")));
    expect(result.current.get(id)?.text).toBe("Too big");
    expect(result.current.isStored(id)).toBe(false);
  });

  it("saves nothing after a sign-out, such as a report that was still being written", () => {
    const { result } = renderHook(() => useReportStorage());
    clearSavedReports();
    act(() => result.current.put(id, report("Too late")));
    expect(localStorage).toHaveLength(0);

    const next = renderHook(() => useReportStorage());
    act(() => next.result.current.put(id, report("Signed in again")));
    expect(next.result.current.get(id)?.text).toBe("Signed in again");
  });

  it("ignores an entry it can't read", () => {
    localStorage.setItem("ttp_report_2026-01-11_standup", "{");
    expect(renderHook(() => useReportStorage()).result.current.get(id)).toBeNull();
  });
});

describe("listWrittenKinds", () => {
  it("lists a week's reports in the order of the tabs, with their project", () => {
    store("2026-01-11_report");
    store("2026-01-11_Co_op_client");
    store("2026-01-11_standup");
    store("2026-01-18_standup");
    store("2026-01-11_to_2026-01-31_standup");
    localStorage.setItem("ttp_report_notes_2026-01-11", "Notes");
    expect(listWrittenKinds("2026-01-11")).toEqual([
      { tone: "standup", project: "" },
      { tone: "client", project: "Co_op" },
      { tone: "report", project: "" },
    ]);
  });
});

describe("getOpeningReport", () => {
  const key = "2026-01-11";
  const last = { tone: "client", project: "Co-op" } as const;

  it("prefers the kind and project shown last, then the kind, then the project", () => {
    store(`${key}_standup`);
    expect(getOpeningReport(key, last, ["Co-op"])).toEqual({ tone: "standup", project: "" });
    store(`${key}_Co-op_report`);
    expect(getOpeningReport(key, last, ["Co-op"])).toEqual({ tone: "report", project: "Co-op" });
    store(`${key}_client`);
    expect(getOpeningReport(key, last, ["Co-op"])).toEqual({ tone: "client", project: "" });
    store(`${key}_Co-op_client`);
    expect(getOpeningReport(key, last, ["Co-op"])).toEqual(last);
  });

  it("stays on the same kind when nothing is written, without a project the week doesn't have", () => {
    expect(getOpeningReport(key, last, ["Co-op"])).toEqual(last);
    store(`${key}_Co-op_client`);
    expect(getOpeningReport(key, last, ["Storefront"])).toEqual({ tone: "client", project: "" });
  });
});

describe("adoptOldRangeReports", () => {
  const newKey = "2026-01-11_to_2026-01-31";

  it("moves a report for the same custom dates to its new key", () => {
    store("2026-01-11_client", report("Month", "Jan 10 – Jan 30, 2026"));
    adoptOldRangeReports("2026-01-11", newKey, ["Jan 11 – Jan 31, 2026", "Jan 10 – Jan 30, 2026"]);
    expect(localStorage.getItem("ttp_report_2026-01-11_client")).toBeNull();
    expect(localStorage.getItem(`ttp_report_${newKey}_client`)).toContain("Month");
  });

  it("leaves the week's own report, and never replaces a newer one", () => {
    store("2026-01-11_client", report("Week"));
    store("2026-01-11_report", report("Old", "Jan 11 – Jan 31, 2026"));
    store(`${newKey}_report`, report("New", "Jan 11 – Jan 31, 2026"));
    adoptOldRangeReports("2026-01-11", newKey, ["Jan 11 – Jan 31, 2026"]);
    expect(localStorage.getItem("ttp_report_2026-01-11_client")).toContain("Week");
    expect(localStorage.getItem(`ttp_report_${newKey}_report`)).toContain("New");
  });
});

describe("useReportNotes", () => {
  it("keeps notes per week and clears the entry when they are emptied", () => {
    const { result, rerender } = renderHook(({ key }) => useReportNotes(key), { initialProps: { key: "2026-01-11" } });
    act(() => result.current[1]("Permits"));
    expect(localStorage.getItem("ttp_report_notes_2026-01-11")).toBe("Permits");

    rerender({ key: "2026-01-18" });
    expect(result.current[0]).toBe("");
    rerender({ key: "2026-01-11" });
    expect(result.current[0]).toBe("Permits");

    act(() => result.current[1](" "));
    expect(localStorage.getItem("ttp_report_notes_2026-01-11")).toBeNull();
  });
});

describe("renameReportProject", () => {
  it("moves the project's reports and notes, and only those", () => {
    store("2026-01-11_Site_standup", report("Week"));
    store("2026-01-11_to_2026-01-20_Site_client", report("Range"));
    store("2026-01-11_Site_two_standup", report("Other project"));
    store("2026-01-11_standup", report("Every project"));
    localStorage.setItem("ttp_report_notes_2026-01-11_Site", "Remember");

    renameReportProject("Site", "Website");

    expect(Object.keys(localStorage).sort()).toEqual([
      "ttp_report_2026-01-11_Site_two_standup",
      "ttp_report_2026-01-11_Website_standup",
      "ttp_report_2026-01-11_standup",
      "ttp_report_2026-01-11_to_2026-01-20_Website_client",
      "ttp_report_notes_2026-01-11_Website",
    ]);
    expect(localStorage.getItem("ttp_report_notes_2026-01-11_Website")).toBe("Remember");
  });

  it("never replaces a report already kept under the new name", () => {
    store("2026-01-11_Site_standup", report("Old"));
    store("2026-01-11_Website_standup", report("Kept"));
    renameReportProject("Site", "Website");
    expect(localStorage.getItem("ttp_report_2026-01-11_Website_standup")).toContain("Kept");
    expect(localStorage.getItem("ttp_report_2026-01-11_Site_standup")).toContain("Old");
  });
});
