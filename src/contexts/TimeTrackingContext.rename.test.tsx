import { act, renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { type DayRecord, type Task, TimeTrackingProvider } from "@/contexts/TimeTrackingContext";
import { useTimeTracking } from "@/hooks/useTimeTracking";

vi.mock("@/hooks/useAuth", () => ({ useAuth: () => ({ isAuthenticated: false, user: null }) }));

const service = vi.hoisted(() => {
  const names = [
    "saveCurrentDay", "getCurrentDay", "saveArchivedDays", "getArchivedDays", "saveProjects", "getProjects",
    "saveClients", "getClients", "saveCategories", "getCategories", "saveTodos", "getTodos", "savePlannedTasks",
    "getPlannedTasks", "upsertPlannedTask", "upsertPlannedTasks", "getInitiatives", "saveInitiatives", "migrateFromLocalStorage",
    "recoverLocalCurrentDay",
  ] as const;
  return Object.fromEntries(names.map((name) => [name, vi.fn()])) as Record<(typeof names)[number], ReturnType<typeof vi.fn>>;
});
vi.mock("@/services/dataService", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/services/dataService")>()),
  createDataService: () => service,
}));

const start = new Date(2026, 10, 2, 9);
const end = new Date(2026, 10, 2, 10);
const task = (id: string, project: string, client: string): Task => ({
  id, title: id, project, client, startTime: start, endTime: end, duration: 3600000, category: "c1",
});
const project = (id: string, name: string, client: string) => ({
  id, name, client, hourlyRate: 100, color: "#000", isBillable: true, archived: false,
});
const planned = (id: string, name: string, client: string) => ({
  id, title: id, project: name, client, status: "done", timeEntries: [], timeSpent: 0,
  createdAt: "2026-10-01T00:00:00.000Z", updatedAt: "2026-10-02T00:00:00.000Z",
});

const load = async () => {
  const { result } = renderHook(() => useTimeTracking(), { wrapper: TimeTrackingProvider });
  await waitFor(() => expect(result.current.loading).toBe(false));
  return result;
};

describe("renaming", () => {
  beforeEach(() => {
    localStorage.clear();
    Object.values(service).forEach((fn) => fn.mockReset().mockResolvedValue(undefined));
    const running = { ...task("now", "Site", "Acme"), endTime: undefined, duration: undefined };
    const day: DayRecord = {
      id: "d1", date: "Nov 2, 2026", startTime: start, endTime: end, totalDuration: 3600000,
      tasks: [task("a", "Site", "Acme"), task("b", "Blog", "Globex")],
    };
    service.getCurrentDay.mockResolvedValue({
      isDayStarted: true, dayStartTime: new Date(), currentTask: running, tasks: [task("t", "Site", "Acme"), running],
    });
    service.getArchivedDays.mockResolvedValue([day]);
    service.getProjects.mockResolvedValue([project("p1", "Site", "Acme"), project("p2", "Blog", "Globex")]);
    service.getClients.mockResolvedValue([]);
    service.getCategories.mockResolvedValue([{ id: "c1", name: "Work", color: "#000", isBillable: true }]);
    service.getTodos.mockResolvedValue([]);
    service.getInitiatives.mockResolvedValue([]);
    service.getPlannedTasks.mockResolvedValue([planned("x", "Site", "Acme"), planned("y", "Blog", "Globex")]);
  });

  // Past tasks used to keep the old name, and their revenue became $0.
  it("gives a project's past, open, and board tasks its new name", async () => {
    const result = await load();
    const revenue = result.current.getRevenueForDay(result.current.archivedDays[0]);
    expect(revenue).toBe(200);

    act(() => result.current.updateProject("p1", { name: "Website" }));

    expect(result.current.archivedDays[0].tasks.map((t) => t.project)).toEqual(["Website", "Blog"]);
    expect(result.current.tasks.map((t) => t.project)).toEqual(["Website", "Website"]);
    expect(result.current.currentTask?.project).toBe("Website");
    expect(result.current.plannedTasks.map((t) => t.project)).toEqual(["Website", "Blog"]);
    expect(result.current.plannedTasks[0].updatedAt).toBe("2026-10-02T00:00:00.000Z");
    expect(result.current.getRevenueForDay(result.current.archivedDays[0])).toBe(revenue);
  });

  it("saves the new name everywhere when saved right after the rename, projects first", async () => {
    const result = await load();
    let projectsSaved = false;
    service.saveProjects.mockImplementation(async () => {
      await Promise.resolve();
      projectsSaved = true;
    });
    service.saveArchivedDays.mockImplementation(async () => expect(projectsSaved).toBe(true));
    let saved: boolean | undefined;
    await act(async () => {
      result.current.updateProject("p1", { name: "Website" });
      saved = await result.current.forceSyncToDatabase();
    });

    expect(saved).toBe(true);
    expect(service.saveArchivedDays.mock.lastCall?.[0][0].tasks[0].project).toBe("Website");
    expect(service.saveCurrentDay.mock.lastCall?.[0].tasks[0].project).toBe("Website");
    expect(service.savePlannedTasks.mock.lastCall?.[0][0].project).toBe("Website");
  });

  it("keeps apart two projects that already share a name", async () => {
    service.getProjects.mockResolvedValue([project("p1", "Site", "Acme"), project("p2", "Site", "Globex")]);
    service.getPlannedTasks.mockResolvedValue([planned("x", "Site", "Acme"), planned("y", "Site", "Globex")]);
    const result = await load();
    act(() => result.current.updateProject("p1", { name: "Website" }));
    expect(result.current.plannedTasks.map((t) => t.project)).toEqual(["Website", "Site"]);
  });

  it("leaves tasks alone when something else about the project changes", async () => {
    const result = await load();
    const { archivedDays, plannedTasks } = result.current;
    act(() => result.current.updateProject("p1", { name: "Site", hourlyRate: 120 }));
    expect(result.current.archivedDays).toBe(archivedDays);
    expect(result.current.plannedTasks).toBe(plannedTasks);
  });

  // Invoices look past work up by the client's name.
  it("gives a client's projects and tasks its new name, so invoices still find them", async () => {
    const result = await load();
    let changed: boolean | undefined;
    act(() => {
      changed = result.current.renameClientEverywhere("Acme", "Acme Works");
    });

    expect(changed).toBe(true);
    const clientOf = (id: string) => result.current.projects.find((p) => p.id === id)?.client;
    expect([clientOf("p1"), clientOf("p2")]).toEqual(["Acme Works", "Globex"]);
    expect(result.current.archivedDays[0].tasks.map((t) => t.client)).toEqual(["Acme Works", "Globex"]);
    expect(result.current.currentTask?.client).toBe("Acme Works");
    expect(result.current.plannedTasks.map((t) => t.client)).toEqual(["Acme Works", "Globex"]);
    const invoice = result.current.generateInvoiceData("Acme Works", new Date(2026, 10, 1), new Date(2026, 10, 3));
    expect(JSON.stringify(invoice)).toContain("Site");
    act(() => {
      changed = result.current.renameClientEverywhere("Nobody", "Somebody");
    });
    expect(changed).toBe(false);
  });
});
