import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { SqlApiService } from "@/services/sqlApiService";
import { CurrentDayArchivedError } from "@/services/currentDayErrors";
import type { CurrentDayData } from "@/services/dataService";

const day: CurrentDayData = {
  isDayStarted: true,
  dayStartTime: new Date("2026-01-01T09:00:00Z"),
  currentTask: null,
  tasks: []
};

function stubResponse(status: number, body: string): void {
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => new Response(body, { status, statusText: "Stubbed" }))
  );
}

describe("SqlApiService.saveCurrentDay", () => {
  beforeEach(() => {
    vi.stubEnv("VITE_SQL_API_URL", "http://localhost:4001/api");
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it("translates a 409 current-day-archived response into CurrentDayArchivedError", async () => {
    stubResponse(409, JSON.stringify({ error: "current-day-archived", archivedTaskIds: ["task-1"] }));
    const service = new SqlApiService();
    await expect(service.saveCurrentDay(day)).rejects.toBeInstanceOf(CurrentDayArchivedError);
  });

  it("rethrows other failures unchanged", async () => {
    stubResponse(500, "boom");
    const service = new SqlApiService();
    await expect(service.saveCurrentDay(day)).rejects.toThrow("SQL backend request failed (500)");
  });
});
