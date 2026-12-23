import { describe, it, expect, beforeEach } from "vitest";
import { renderHook, act } from "@testing-library/react";
import { useTaskBoardView } from "@/hooks/useTaskBoardView";

const STORAGE_KEY = "timetracker_task_board_view";

describe("useTaskBoardView", () => {
  it("defaults to the board, persists the table view, and ignores an unknown one", () => {
    localStorage.clear();
    const { result } = renderHook(() => useTaskBoardView());
    expect(result.current.viewMode).toBe("board");
    act(() => result.current.setViewMode("table"));
    expect(renderHook(() => useTaskBoardView()).result.current.viewMode).toBe("table");
    localStorage.setItem("timetracker_task_board_view", JSON.stringify({ viewMode: "gantt" }));
    expect(renderHook(() => useTaskBoardView()).result.current.viewMode).toBe("board");
  });

  beforeEach(() => {
    localStorage.clear();
  });

  it("defaults to oldest-first with no filters", () => {
    const { result } = renderHook(() => useTaskBoardView());
    expect(result.current.sortBy).toBe("oldest");
    expect(result.current.hasActiveFilters).toBe(false);
  });

  it("maps the removed priority sort from older saves to oldest-first", () => {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ sortBy: "priority", filters: { project: "Acme" } }),
    );
    const { result } = renderHook(() => useTaskBoardView());
    expect(result.current.sortBy).toBe("oldest");
    expect(result.current.filters.project).toBe("Acme");
  });

  it("applies several filter changes in one batch without losing any", () => {
    const { result } = renderHook(() => useTaskBoardView());
    act(() => {
      result.current.setFilter("project", "Acme");
      result.current.setFilter("client", "Globex");
    });
    expect(result.current.filters).toEqual({
      project: "Acme",
      client: "Globex",
      category: "all",
      initiative: "all",
    });
    act(() => {
      result.current.setFilters({ project: "all", client: "all" });
    });
    expect(result.current.hasActiveFilters).toBe(false);
    expect(JSON.parse(localStorage.getItem(STORAGE_KEY)!).filters.project).toBe("all");
  });

  it("remembers the active status tab across mounts", () => {
    const first = renderHook(() => useTaskBoardView());
    expect(first.result.current.activeStatus).toBe("todo");
    act(() => first.result.current.setActiveStatus("blocked"));
    first.unmount();
    const second = renderHook(() => useTaskBoardView());
    expect(second.result.current.activeStatus).toBe("blocked");
  });

  it("falls back to To Do when the saved status is missing or invalid", () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ activeStatus: "archived" }));
    expect(renderHook(() => useTaskBoardView()).result.current.activeStatus).toBe("todo");
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ sortBy: "title" }));
    expect(renderHook(() => useTaskBoardView()).result.current.activeStatus).toBe("todo");
  });
  it("shows done tasks from the last 30 days by default, and that is not an active filter", () => {
    const { result } = renderHook(() => useTaskBoardView());
    expect(result.current.doneRange).toBe("30d");
    expect(result.current.hasActiveFilters).toBe(false);
  });

  it("remembers the done range across mounts and keeps it when filters are cleared", () => {
    const first = renderHook(() => useTaskBoardView());
    act(() => first.result.current.setDoneRange("hide"));
    act(() => first.result.current.clearFilters());
    expect(first.result.current.doneRange).toBe("hide");
    first.unmount();
    expect(renderHook(() => useTaskBoardView()).result.current.doneRange).toBe("hide");
  });

  it("falls back to 30 days when the saved done range is missing or invalid", () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ doneRange: "forever" }));
    expect(renderHook(() => useTaskBoardView()).result.current.doneRange).toBe("30d");
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ sortBy: "title" }));
    expect(renderHook(() => useTaskBoardView()).result.current.doneRange).toBe("30d");
  });

  it("shows every badge by default, remembers hidden ones, and drops unknown saved values", () => {
    const { result } = renderHook(() => useTaskBoardView());
    expect(result.current.hiddenBadges).toEqual([]);
    act(() => {
      result.current.setBadgeVisible("client", false);
      result.current.setBadgeVisible("time", false);
      result.current.setBadgeVisible("client", true);
    });
    expect(renderHook(() => useTaskBoardView()).result.current.hiddenBadges).toEqual(["time"]);
    expect(result.current.hasActiveFilters).toBe(false);
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ hiddenBadges: ["priority", "project"] }));
    expect(renderHook(() => useTaskBoardView()).result.current.hiddenBadges).toEqual(["project"]);
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ hiddenBadges: "project" }));
    expect(renderHook(() => useTaskBoardView()).result.current.hiddenBadges).toEqual([]);
  });

  it("doesn't group by default, remembers grouping by initiative, and ignores an invalid saved value", () => {
    const { result } = renderHook(() => useTaskBoardView());
    expect(result.current.groupBy).toBe("none");
    act(() => result.current.setGroupBy("initiative"));
    expect(renderHook(() => useTaskBoardView()).result.current.groupBy).toBe("initiative");
    expect(result.current.hasActiveFilters).toBe(false);
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ groupBy: "client" }));
    expect(renderHook(() => useTaskBoardView()).result.current.groupBy).toBe("none");
  });
});
