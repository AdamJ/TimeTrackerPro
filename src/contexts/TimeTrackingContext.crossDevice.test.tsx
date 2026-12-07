import { describe, it, expect, vi, beforeEach } from "vitest";
import { renderHook, act, waitFor } from "@testing-library/react";
import { TimeTrackingProvider } from "@/contexts/TimeTrackingContext";
import type { DayRecord, Task } from "@/contexts/TimeTrackingContext";
import type { CurrentDayData } from "@/services/dataService";
import { useTimeTracking } from "@/hooks/useTimeTracking";

// Signed-in mode, so the context reconciles against the (mocked) server.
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

const yesterdayAt9 = () => {
  const date = new Date();
  date.setDate(date.getDate() - 1);
  date.setHours(9, 0, 0, 0);
  return date;
};

const makeTask = (id: string, startTime: Date): Task => ({
  id,
  title: `Task ${id}`,
  startTime,
  endTime: new Date(startTime.getTime() + 60 * 60 * 1000),
  duration: 60 * 60 * 1000
});

const notStarted: CurrentDayData = {
  isDayStarted: false,
  dayStartTime: null,
  currentTask: null,
  tasks: []
};

describe("cross-device archive reconciliation", () => {
  let staleDay: CurrentDayData;

  beforeEach(() => {
    localStorage.clear();
    Object.values(mockDataService).forEach(fn => fn.mockReset());
    Object.values(mockDataService).forEach(fn => fn.mockResolvedValue(undefined));
    mockDataService.getProjects.mockResolvedValue([]);
    mockDataService.getClients.mockResolvedValue([]);
    mockDataService.getCategories.mockResolvedValue([]);
    mockDataService.getTodos.mockResolvedValue([]);
    mockDataService.getPlannedTasks.mockResolvedValue([]);
    mockDataService.getInitiatives.mockResolvedValue([]);
    mockDataService.migrateFromLocalStorage.mockResolvedValue(true);
    mockDataService.recoverLocalCurrentDay.mockResolvedValue(true);

    const start = yesterdayAt9();
    staleDay = {
      isDayStarted: true,
      dayStartTime: start,
      currentTask: null,
      tasks: [makeTask("t1", start)]
    };
  });

  const archivedCopy = (): DayRecord => ({
    id: "day-1",
    date: staleDay.dayStartTime!.toDateString(),
    tasks: staleDay.tasks,
    totalDuration: 60 * 60 * 1000,
    startTime: staleDay.dayStartTime!,
    endTime: new Date(staleDay.dayStartTime!.getTime() + 60 * 60 * 1000)
  });

  it("does not offer the Unfinished Work Day prompt for a day another device already archived", async () => {
    // This device loaded the day before it was archived elsewhere...
    mockDataService.getCurrentDay.mockResolvedValueOnce(staleDay);
    mockDataService.getArchivedDays.mockResolvedValueOnce([]);
    // ...and the server now says it is archived.
    mockDataService.getCurrentDay.mockResolvedValue(notStarted);
    mockDataService.getArchivedDays.mockResolvedValue([archivedCopy()]);

    const { result } = renderHook(() => useTimeTracking(), { wrapper });
    await waitFor(() => expect(result.current.loading).toBe(false));

    await waitFor(() => expect(result.current.isDayStarted).toBe(false));
    expect(result.current.isDayStale).toBe(false);
    expect(result.current.tasks).toEqual([]);
    expect(result.current.archivedDays).toHaveLength(1);
    expect(mockDataService.saveCurrentDay).not.toHaveBeenCalled();
  });

  it("still offers the prompt when the server holds the same unfinished day", async () => {
    mockDataService.getCurrentDay.mockResolvedValue(staleDay);
    mockDataService.getArchivedDays.mockResolvedValue([]);

    const { result } = renderHook(() => useTimeTracking(), { wrapper });
    await waitFor(() => expect(result.current.loading).toBe(false));

    await waitFor(() => expect(result.current.isDayStale).toBe(true));
    expect(result.current.tasks).toHaveLength(1);
  });

  it("Discard deletes nothing when the day was archived elsewhere after the prompt opened", async () => {
    mockDataService.getCurrentDay.mockResolvedValue(staleDay);
    mockDataService.getArchivedDays.mockResolvedValue([]);

    const { result } = renderHook(() => useTimeTracking(), { wrapper });
    await waitFor(() => expect(result.current.isDayStale).toBe(true));

    // Another device archives the day while the prompt is showing.
    mockDataService.getCurrentDay.mockResolvedValue(notStarted);
    mockDataService.getArchivedDays.mockResolvedValue([archivedCopy()]);

    await act(async () => {
      await result.current.discardDay();
    });

    expect(mockDataService.saveCurrentDay).not.toHaveBeenCalled();
    expect(result.current.isDayStarted).toBe(false);
    expect(result.current.archivedDays).toHaveLength(1);
  });

  it("Discard clears the server's current day when it holds the same day", async () => {
    mockDataService.getCurrentDay.mockResolvedValue(staleDay);
    mockDataService.getArchivedDays.mockResolvedValue([]);

    const { result } = renderHook(() => useTimeTracking(), { wrapper });
    await waitFor(() => expect(result.current.isDayStale).toBe(true));

    await act(async () => {
      await result.current.discardDay();
    });

    expect(mockDataService.saveCurrentDay).toHaveBeenCalledWith(notStarted);
    expect(result.current.isDayStarted).toBe(false);
    expect(result.current.tasks).toEqual([]);
  });

  it("keeps a local day that never reached the server instead of adopting the server's empty day", async () => {
    // Loaded from a local crash copy / offline work: the server has no such day
    // and none of its tasks are archived.
    mockDataService.getCurrentDay.mockResolvedValueOnce(staleDay);
    mockDataService.getCurrentDay.mockResolvedValue(notStarted);
    mockDataService.getArchivedDays.mockResolvedValue([]);

    const { result } = renderHook(() => useTimeTracking(), { wrapper });
    await waitFor(() => expect(result.current.isDayStale).toBe(true));
    expect(result.current.tasks).toHaveLength(1);
  });
});
