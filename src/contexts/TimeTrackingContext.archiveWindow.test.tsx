import { describe, it, expect, vi, beforeEach } from "vitest";
import { renderHook, act, waitFor } from "@testing-library/react";
import { TimeTrackingProvider } from "@/contexts/TimeTrackingContext";
import type { DayRecord } from "@/contexts/TimeTrackingContext";
import { useTimeTracking } from "@/hooks/useTimeTracking";

vi.mock("@/hooks/useAuth", () => ({
  useAuth: () => ({
    isAuthenticated: true,
    loading: false,
    user: { id: "user-1" }
  })
}));

const mockDataService = {
  saveCurrentDay: vi.fn(),
  getCurrentDay: vi.fn(),
  saveArchivedDays: vi.fn(),
  getArchivedDays: vi.fn(),
  getRecentArchivedDays: vi.fn(),
  updateArchivedDay: vi.fn(),
  deleteArchivedDay: vi.fn(),
  saveProjects: vi.fn(),
  getProjects: vi.fn(),
  deleteProject: vi.fn(),
  saveClients: vi.fn(),
  getClients: vi.fn(),
  upsertClient: vi.fn(),
  saveCategories: vi.fn(),
  getCategories: vi.fn(),
  deleteCategory: vi.fn(),
  saveTodos: vi.fn(),
  getTodos: vi.fn(),
  deleteTodo: vi.fn(),
  savePlannedTasks: vi.fn(),
  getPlannedTasks: vi.fn(),
  upsertPlannedTask: vi.fn(),
  deletePlannedTask: vi.fn(),
  saveInitiatives: vi.fn(),
  getInitiatives: vi.fn(),
  upsertInitiative: vi.fn(),
  deleteInitiative: vi.fn(),
  migrateFromLocalStorage: vi.fn(),
  recoverLocalCurrentDay: vi.fn(),
  migrateToLocalStorage: vi.fn()
};

vi.mock("@/services/dataService", async () => {
  const actual = await vi.importActual<typeof import("@/services/dataService")>("@/services/dataService");
  return {
    ...actual,
    createDataService: () => mockDataService
  };
});

const wrapper = ({ children }: { children: React.ReactNode }) => (
  <TimeTrackingProvider>{children}</TimeTrackingProvider>
);

const HOUR = 60 * 60 * 1000;
const makeDay = (id: string, daysAgo: number, project = "Alpha"): DayRecord => {
  const startTime = new Date();
  startTime.setDate(startTime.getDate() - daysAgo);
  startTime.setHours(9, 0, 0, 0);
  const endTime = new Date(startTime.getTime() + HOUR);
  return {
    id,
    date: startTime.toDateString(),
    startTime,
    endTime,
    totalDuration: HOUR,
    tasks: [{ id: `${id}-t`, title: `Task ${id}`, startTime, endTime, duration: HOUR, project }]
  };
};
const recent = makeDay("recent", 3);
const old = makeDay("old", 40);

const open = async () => {
  const view = renderHook(() => useTimeTracking(), { wrapper });
  await waitFor(() => expect(view.result.current.loading).toBe(false));
  return view.result;
};
const ids = (days: DayRecord[] | null) => days?.map(day => day.id);

describe("opening with only the latest archived days", () => {
  beforeEach(() => {
    localStorage.clear();
    localStorage.setItem("timetracker_guest_migrated_user", "user-1");
    Object.values(mockDataService).forEach(fn => fn.mockReset().mockResolvedValue(undefined));
    (["getProjects", "getClients", "getCategories", "getTodos", "getPlannedTasks", "getInitiatives"] as const)
      .forEach(name => mockDataService[name].mockResolvedValue([]));
    mockDataService.getCurrentDay.mockResolvedValue(null);
    mockDataService.recoverLocalCurrentDay.mockResolvedValue(true);
    mockDataService.getRecentArchivedDays.mockResolvedValue([recent]);
    // New objects, as a second read returns.
    mockDataService.getArchivedDays.mockResolvedValue([{ ...recent }, old]);
  });

  it("sends every read at once and leaves the older days alone", async () => {
    let answerDay: (day: null) => void = () => undefined;
    mockDataService.getCurrentDay.mockReturnValue(new Promise(resolve => { answerDay = resolve; }));
    const { result } = renderHook(() => useTimeTracking(), { wrapper });

    await waitFor(() => expect(mockDataService.getInitiatives).toHaveBeenCalledTimes(1));
    expect(mockDataService.getPlannedTasks).toHaveBeenCalledTimes(1);
    expect(result.current.loading).toBe(true);
    await act(async () => answerDay(null));

    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(ids(result.current.archivedDays)).toEqual(["recent"]);
    expect(mockDataService.getArchivedDays).not.toHaveBeenCalled();
    const since = mockDataService.getRecentArchivedDays.mock.calls[0][0] as Date;
    expect(since.getHours()).toBe(0);
    expect(new Date(since.getFullYear(), since.getMonth(), since.getDate() + 14).toDateString()).toBe(new Date().toDateString());
  });

  it("reads the older days once, keeping edits made here since", async () => {
    const result = await open();
    await act(async () => { await result.current.updateArchivedDay("recent", { notes: "Edited" }); });

    let loaded: (DayRecord[] | null)[] = [];
    await act(async () => {
      loaded = await Promise.all([result.current.loadFullArchive(), result.current.loadFullArchive()]);
    });
    await act(async () => { await result.current.loadFullArchive(); });

    expect(loaded.map(ids)).toEqual([["recent", "old"], ["recent", "old"]]);
    expect(result.current.archivedDays[0].notes).toBe("Edited");
    expect(result.current.archiveSince).toBeNull();
    expect(mockDataService.getArchivedDays).toHaveBeenCalledTimes(1);
  });

  it("puts older days in a file made right after loading them", async () => {
    const result = await open();
    const { exportToCSV, loadFullArchive } = result.current;
    await act(async () => { await loadFullArchive(); });
    expect(exportToCSV()).toContain("Task old");
  });

  it("can try again after a failed read", async () => {
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const result = await open();
    mockDataService.getArchivedDays.mockRejectedValueOnce(new Error("offline"));
    let loaded: DayRecord[] | null = [];
    await act(async () => { loaded = await result.current.loadFullArchive(); });
    expect(loaded).toBeNull();
    expect(result.current.archiveSince).not.toBeNull();

    await act(async () => { loaded = await result.current.loadFullArchive(); });
    expect(ids(loaded)).toEqual(["recent", "old"]);
    consoleError.mockRestore();
  });

  it("imports nothing when it can't check the older days for duplicates", async () => {
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const result = await open();
    const csv = result.current.exportToCSV();
    mockDataService.getArchivedDays.mockRejectedValue(new Error("offline"));
    let outcome = { success: true };
    await act(async () => { outcome = await result.current.importFromCSV(csv); });
    expect(outcome.success).toBe(false);
    expect(mockDataService.saveArchivedDays).not.toHaveBeenCalled();
    consoleError.mockRestore();
  });

  it("loads every day from a backend that can't load part of them", async () => {
    const { getRecentArchivedDays } = mockDataService;
    (mockDataService as Partial<typeof mockDataService>).getRecentArchivedDays = undefined;
    try {
      const result = await open();
      expect(ids(result.current.archivedDays)).toEqual(["recent", "old"]);
      expect(result.current.archiveSince).toBeNull();
    } finally {
      mockDataService.getRecentArchivedDays = getRecentArchivedDays;
    }
  });
});
