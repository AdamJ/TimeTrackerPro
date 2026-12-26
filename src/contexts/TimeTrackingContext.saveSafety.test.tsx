import { describe, it, expect, vi, beforeEach } from "vitest";
import { renderHook, act, waitFor } from "@testing-library/react";
import { TimeTrackingProvider } from "@/contexts/TimeTrackingContext";
import type { Task } from "@/contexts/TimeTrackingContext";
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

const mockToast = vi.hoisted(() => vi.fn());
vi.mock("@/hooks/use-toast", () => ({ toast: mockToast, useToast: () => ({ toast: mockToast }) }));

const wrapper = ({ children }: { children: React.ReactNode }) => (
  <TimeTrackingProvider>{children}</TimeTrackingProvider>
);

const makeTask = (id: string, startTime: Date): Task => ({
  id,
  title: `Task ${id}`,
  startTime,
  endTime: new Date(startTime.getTime() + 60 * 60 * 1000),
  duration: 60 * 60 * 1000
});

const COPY_KEY = "timetracker_current_day";
const localCopyTasks = () => JSON.parse(localStorage.getItem(COPY_KEY) ?? "{}").tasks?.map((t: Task) => t.id);

describe("protecting the open day", () => {
  let serverDay: CurrentDayData;

  beforeEach(() => {
    localStorage.clear();
    mockToast.mockReset();
    vi.spyOn(console, "error").mockImplementation(() => {});
    Object.values(mockDataService).forEach(fn => fn.mockReset().mockResolvedValue(undefined));
    [
      mockDataService.getArchivedDays,
      mockDataService.getProjects,
      mockDataService.getClients,
      mockDataService.getCategories,
      mockDataService.getTodos,
      mockDataService.getPlannedTasks,
      mockDataService.getInitiatives
    ].forEach(fn => fn.mockResolvedValue([]));
    mockDataService.migrateFromLocalStorage.mockResolvedValue(true);
    mockDataService.recoverLocalCurrentDay.mockResolvedValue(true);

    const start = new Date();
    start.setHours(0, 0, 0, 0);
    serverDay = {
      isDayStarted: true,
      dayStartTime: start,
      currentTask: null,
      tasks: [makeTask("t1", start), makeTask("t2", start)]
    };
    mockDataService.getCurrentDay.mockImplementation(async () => serverDay);
  });

  const load = async () => {
    const { result } = renderHook(() => useTimeTracking(), { wrapper });
    await waitFor(() => expect(result.current.loading).toBe(false));
    return result;
  };

  describe("when the data can't be loaded", () => {
    beforeEach(() => mockDataService.getCurrentDay.mockRejectedValueOnce(new Error("offline")));

    it("saves nothing over the account's day", async () => {
      const result = await load();
      expect(result.current.loadFailed).toBe(true);

      let saved: boolean | undefined;
      await act(async () => {
        result.current.startDay();
        saved = await result.current.forceSyncToDatabase();
      });
      expect(saved).toBe(false);
      expect(mockDataService.saveCurrentDay).not.toHaveBeenCalled();
      expect(mockDataService.saveProjects).not.toHaveBeenCalled();
      expect(mockDataService.saveCategories).not.toHaveBeenCalled();
    });

    it("loads again, instead of saving, once back online", async () => {
      const result = await load();
      act(() => void window.dispatchEvent(new Event("online")));
      await waitFor(() => expect(result.current.tasks).toHaveLength(2));
      expect(result.current.loadFailed).toBe(false);
      expect(mockDataService.saveCurrentDay).not.toHaveBeenCalled();
    });

    it("loads again on request", async () => {
      const result = await load();
      act(() => result.current.retryLoad());
      await waitFor(() => expect(result.current.tasks).toHaveLength(2));
      expect(result.current.loadFailed).toBe(false);
    });
  });

  it("reports a failed save when only the open day fails", async () => {
    const result = await load();
    mockDataService.saveCurrentDay.mockRejectedValue(new Error("down"));
    let saved: boolean | undefined;
    await act(async () => {
      saved = await result.current.forceSyncToDatabase();
    });
    expect(saved).toBe(false);
    expect(result.current.hasUnsavedChanges).toBe(true);
    // The caller reports it, so it isn't said twice.
    expect(mockToast).not.toHaveBeenCalled();
  });

  it("marks a change that couldn't be saved, keeps it on this device, and says so once", async () => {
    const result = await load();
    mockDataService.saveCurrentDay.mockRejectedValue(new Error("down"));
    await act(async () => result.current.deleteTask("t1"));
    expect(result.current.hasUnsavedChanges).toBe(true);
    expect(localCopyTasks()).toEqual(["t2"]);
    await act(async () => result.current.startNewTask("Next"));
    expect(localCopyTasks()).toHaveLength(2);
    expect(mockToast).toHaveBeenCalledOnce();

    // Once a save works, the device copy follows it. A bigger old copy would bring deleted tasks back.
    mockDataService.saveCurrentDay.mockResolvedValue(undefined);
    await act(async () => result.current.deleteTask("t2"));
    expect(localCopyTasks()).toHaveLength(1);
  });

  it("isn't unsaved after a change that saved", async () => {
    const result = await load();
    await act(async () => result.current.deleteTask("t1"));
    expect(mockDataService.saveCurrentDay).toHaveBeenCalledOnce();
    expect(result.current.hasUnsavedChanges).toBe(false);
  });

  it("marks a board task that couldn't be saved", async () => {
    const result = await load();
    mockDataService.upsertPlannedTask.mockRejectedValue(new Error("down"));
    await act(async () => result.current.addPlannedTask({ title: "Draft copy" }));
    expect(result.current.hasUnsavedChanges).toBe(true);
  });

  it("shows a task another device added to the same day when returning to the app", async () => {
    const result = await load();
    serverDay = { ...serverDay, tasks: [...serverDay.tasks, makeTask("t3", serverDay.dayStartTime!)] };
    act(() => void document.dispatchEvent(new Event("visibilitychange")));
    await waitFor(() => expect(result.current.tasks).toHaveLength(3));
    expect(mockDataService.saveCurrentDay).not.toHaveBeenCalled();
  });

  it("shows a bigger day recovered from this device, so the next save doesn't delete it", async () => {
    const recovered = { ...serverDay, tasks: [...serverDay.tasks, makeTask("t3", serverDay.dayStartTime!)] };
    localStorage.setItem(COPY_KEY, JSON.stringify({ ...recovered, _v: 1 }));
    const upload = async () => {
      serverDay = recovered;
      return true;
    };
    mockDataService.recoverLocalCurrentDay.mockImplementation(upload);
    mockDataService.migrateFromLocalStorage.mockImplementation(upload);
    const result = await load();
    expect(result.current.tasks.map(task => task.id)).toEqual(["t1", "t2", "t3"]);
  });

  // Signing out only warns about unsaved changes, so this work used to be erased without a word.
  it("shows a day that still can't be uploaded, and marks it unsaved", async () => {
    const local = { ...serverDay, tasks: [...serverDay.tasks, makeTask("t3", serverDay.dayStartTime!)] };
    localStorage.setItem(COPY_KEY, JSON.stringify({ ...local, _v: 1 }));
    mockDataService.recoverLocalCurrentDay.mockResolvedValue(false);
    mockDataService.migrateFromLocalStorage.mockResolvedValue(false);
    const result = await load();
    expect(result.current.tasks).toHaveLength(3);
    expect(result.current.hasUnsavedChanges).toBe(true);
  });

  it("posts a day that ended before a reload with its last task's end, not the time it is posted", async () => {
    serverDay = { ...serverDay, isDayStarted: false };
    const result = await load();
    await act(async () => {
      await result.current.postDay();
    });
    const [[day]] = mockDataService.saveArchivedDays.mock.calls[0];
    expect(day.endTime).toEqual(serverDay.tasks[1].endTime);
  });
});
