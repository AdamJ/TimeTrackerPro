import { describe, it, expect, vi, beforeEach } from "vitest";
import { renderHook, waitFor } from "@testing-library/react";
import { TimeTrackingProvider } from "@/contexts/TimeTrackingContext";
import type { CurrentDayData } from "@/services/dataService";
import { useTimeTracking } from "@/hooks/useTimeTracking";
import { GUEST_MIGRATION_MARKER_KEY } from "@/services/localStorageService/guestMigration";

const auth = vi.hoisted(() => ({
  isAuthenticated: true,
  user: { id: "user-1" } as { id: string } | null
}));

vi.mock("@/hooks/useAuth", () => ({
  useAuth: () => ({ ...auth, loading: false })
}));

const mockDataService = vi.hoisted(() => {
  const names = [
    "saveCurrentDay", "getCurrentDay", "saveArchivedDays", "getArchivedDays",
    "updateArchivedDay", "deleteArchivedDay", "saveProjects", "getProjects",
    "deleteProject", "saveClients", "getClients", "upsertClient",
    "saveCategories", "getCategories", "deleteCategory", "saveTodos", "getTodos",
    "deleteTodo", "savePlannedTasks", "getPlannedTasks", "upsertPlannedTask",
    "deletePlannedTask", "saveInitiatives", "getInitiatives", "upsertInitiative",
    "deleteInitiative", "migrateFromLocalStorage", "recoverLocalCurrentDay",
    "migrateToLocalStorage"
  ];
  return Object.fromEntries(names.map(name => [name, vi.fn()])) as Record<string, ReturnType<typeof vi.fn>>;
});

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

const serverDay: CurrentDayData = {
  isDayStarted: true,
  dayStartTime: new Date(),
  currentTask: null,
  tasks: []
};

const renderLoaded = async () => {
  const hook = renderHook(() => useTimeTracking(), { wrapper });
  await waitFor(() => expect(hook.result.current.loading).toBe(false));
  return hook;
};

describe("guest data migration on signed-in load", () => {
  beforeEach(() => {
    localStorage.clear();
    auth.isAuthenticated = true;
    auth.user = { id: "user-1" };
    Object.values(mockDataService).forEach(fn => {
      fn.mockReset();
      fn.mockResolvedValue(undefined);
    });
    mockDataService.getCurrentDay.mockResolvedValue(serverDay);
    mockDataService.getArchivedDays.mockResolvedValue([]);
    mockDataService.getProjects.mockResolvedValue([]);
    mockDataService.getClients.mockResolvedValue([]);
    mockDataService.getCategories.mockResolvedValue([]);
    mockDataService.getTodos.mockResolvedValue([]);
    mockDataService.getPlannedTasks.mockResolvedValue([]);
    mockDataService.getInitiatives.mockResolvedValue([]);
    mockDataService.migrateFromLocalStorage.mockResolvedValue(true);
    mockDataService.recoverLocalCurrentDay.mockResolvedValue(true);
  });

  it("runs the full migration on the first signed-in load and remembers the account", async () => {
    await renderLoaded();

    expect(mockDataService.migrateFromLocalStorage).toHaveBeenCalledTimes(1);
    expect(mockDataService.recoverLocalCurrentDay).not.toHaveBeenCalled();
    // Planned tasks and initiatives are re-read after the migration.
    expect(mockDataService.getPlannedTasks).toHaveBeenCalledTimes(2);
    expect(mockDataService.getInitiatives).toHaveBeenCalledTimes(2);
    expect(localStorage.getItem(GUEST_MIGRATION_MARKER_KEY)).toBe("user-1");
  });

  it("skips the full migration on later signed-in loads but still recovers the crash copy", async () => {
    localStorage.setItem(GUEST_MIGRATION_MARKER_KEY, "user-1");

    await renderLoaded();

    expect(mockDataService.migrateFromLocalStorage).not.toHaveBeenCalled();
    // Compared against the day the load already read, so no extra read.
    expect(mockDataService.recoverLocalCurrentDay).toHaveBeenCalledWith(serverDay);
    expect(mockDataService.getCurrentDay).toHaveBeenCalledTimes(1);
    expect(mockDataService.getPlannedTasks).toHaveBeenCalledTimes(1);
    expect(mockDataService.getInitiatives).toHaveBeenCalledTimes(1);
  });

  it("runs the full migration when a different account signs in on this device", async () => {
    localStorage.setItem(GUEST_MIGRATION_MARKER_KEY, "someone-else");

    await renderLoaded();

    expect(mockDataService.migrateFromLocalStorage).toHaveBeenCalledTimes(1);
    expect(localStorage.getItem(GUEST_MIGRATION_MARKER_KEY)).toBe("user-1");
  });

  it("retries the full migration next load when it fails", async () => {
    mockDataService.migrateFromLocalStorage.mockResolvedValue(false);

    await renderLoaded();

    expect(localStorage.getItem(GUEST_MIGRATION_MARKER_KEY)).toBeNull();
  });

  it("forgets the migration once the app is used as a guest", async () => {
    localStorage.setItem(GUEST_MIGRATION_MARKER_KEY, "user-1");
    auth.isAuthenticated = false;
    auth.user = null;

    await renderLoaded();

    expect(localStorage.getItem(GUEST_MIGRATION_MARKER_KEY)).toBeNull();
    expect(mockDataService.migrateFromLocalStorage).not.toHaveBeenCalled();
    expect(mockDataService.recoverLocalCurrentDay).not.toHaveBeenCalled();
  });
});
