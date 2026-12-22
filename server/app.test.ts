// @vitest-environment node
import type { AddressInfo } from "node:net";
import type { Server } from "node:http";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("./repositories/projects", () => ({
  getProjects: vi.fn(async () => [{ id: "p1", name: "Project A" }]),
  saveProjects: vi.fn(async () => undefined)
}));
vi.mock("./repositories/archivedDays", () => ({}));
vi.mock("./repositories/categories", () => ({}));
vi.mock("./repositories/clients", () => ({ upsertClient: vi.fn(async () => undefined) }));
vi.mock("./repositories/currentDay", () => ({
  getCurrentDay: vi.fn(async () => null),
  saveCurrentDay: vi.fn(async () => undefined)
}));
vi.mock("./repositories/plannedTasks", () => ({ upsertPlannedTask: vi.fn(async () => undefined) }));
vi.mock("./repositories/initiatives", () => ({ upsertInitiative: vi.fn(async () => undefined) }));
vi.mock("./repositories/todos", () => ({}));

import { createApp, parseAllowedOrigins, type AppOptions } from "./app";
import { CurrentDayArchivedError } from "./currentDayErrors";
import * as currentDay from "./repositories/currentDay";

let server: Server | undefined;

async function start(options: AppOptions): Promise<string> {
  server = createApp(options).listen(0, "127.0.0.1");
  await new Promise((resolve) => server?.once("listening", resolve));
  const { port } = server.address() as AddressInfo;
  return `http://127.0.0.1:${port}`;
}

afterEach(async () => {
  if (!server) return;
  server.closeAllConnections?.();
  await new Promise((resolve) => server.close(resolve));
  server = undefined;
});

describe("SQL API access control", () => {
  it("rejects requests without the bearer token", async () => {
    const base = await start({ allowedOrigins: ["http://localhost:8080"], apiToken: "secret" });
    const res = await fetch(`${base}/api/projects`);
    expect(res.status).toBe(401);
  });

  it("rejects a wrong bearer token", async () => {
    const base = await start({ allowedOrigins: ["http://localhost:8080"], apiToken: "secret" });
    const res = await fetch(`${base}/api/projects`, { headers: { Authorization: "Bearer nope" } });
    expect(res.status).toBe(401);
  });

  it("accepts the correct bearer token", async () => {
    const base = await start({ allowedOrigins: ["http://localhost:8080"], apiToken: "secret" });
    const res = await fetch(`${base}/api/projects`, { headers: { Authorization: "Bearer secret" } });
    expect(res.status).toBe(200);
  });

  it("leaves the health check open", async () => {
    const base = await start({ allowedOrigins: ["http://localhost:8080"], apiToken: "secret" });
    const res = await fetch(`${base}/api/health`);
    expect(res.status).toBe(200);
  });

  it("only sends CORS headers to allowed origins", async () => {
    const base = await start({ allowedOrigins: ["http://localhost:8080"] });
    const allowed = await fetch(`${base}/api/projects`, { headers: { Origin: "http://localhost:8080" } });
    const foreign = await fetch(`${base}/api/projects`, { headers: { Origin: "https://evil.example" } });
    expect(allowed.headers.get("access-control-allow-origin")).toBe("http://localhost:8080");
    expect(foreign.headers.get("access-control-allow-origin")).toBeNull();
  });
});

describe("current-day archived guard", () => {
  it("returns 409 with the archived task ids when the save carries archived tasks", async () => {
    vi.mocked(currentDay.saveCurrentDay).mockRejectedValueOnce(
      new CurrentDayArchivedError(["task-1", "task-2"])
    );
    const base = await start({ allowedOrigins: ["http://localhost:8080"] });
    const res = await fetch(`${base}/api/current-day`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isDayStarted: false, dayStartTime: null, currentTask: null, tasks: [] }),
    });
    expect(res.status).toBe(409);
    expect(await res.json()).toEqual({ error: "current-day-archived", archivedTaskIds: ["task-1", "task-2"] });
  });
});

describe("request validation", () => {
  it("rejects a PUT :id whose body id differs from the path id", async () => {
    const base = await start({ allowedOrigins: ["http://localhost:8080"] });
    const res = await fetch(`${base}/api/clients/c1`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: "other", name: "Client" }),
    });
    expect(res.status).toBe(400);
  });

  it("accepts a PUT :id whose body id matches the path id", async () => {
    const base = await start({ allowedOrigins: ["http://localhost:8080"] });
    const res = await fetch(`${base}/api/clients/c1`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: "c1", name: "Client" }),
    });
    expect(res.status).toBe(204);
  });

  it("rejects a bulk save that is not an array", async () => {
    const base = await start({ allowedOrigins: ["http://localhost:8080"] });
    const res = await fetch(`${base}/api/projects`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: "p1" }),
    });
    expect(res.status).toBe(400);
  });

  it("rejects a bulk save entry without an id", async () => {
    const base = await start({ allowedOrigins: ["http://localhost:8080"] });
    const res = await fetch(`${base}/api/projects`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify([{ name: "No id" }]),
    });
    expect(res.status).toBe(400);
  });
});

describe("parseAllowedOrigins", () => {
  it("defaults to the Vite dev origin", () => {
    expect(parseAllowedOrigins(undefined)).toEqual(["http://localhost:8080"]);
  });

  it("splits and trims a comma-separated list", () => {
    expect(parseAllowedOrigins("https://a.example, tauri://localhost ,")).toEqual([
      "https://a.example",
      "tauri://localhost"
    ]);
  });
});
