import { describe, expect, it } from "vitest";
import type { Client, DayRecord, Project } from "@/contexts/TimeTrackingContext";
import {
  getDaysInSpan,
  getDownloadName,
  getDownloadSpan,
  getInvoiceClients,
  getSafeUrl,
  groupProjectsByClient,
  isNameTaken,
} from "@/utils/settingsUtils";

const project = (name: string, client: string, more: Partial<Project> = {}): Project => ({
  id: name,
  name,
  client,
  color: "#000",
  ...more,
});
const client = (name: string, archived = false): Client => ({
  id: name,
  name,
  archived,
  createdAt: "2026-01-01T00:00:00.000Z",
});
const day = (id: string, startTime: Date, clients: string[] = []) =>
  ({ id, startTime, tasks: clients.map((name) => ({ client: name })) }) as unknown as DayRecord;
const none = { from: "", to: "" };

describe("groupProjectsByClient", () => {
  it("lists active projects under their client, and clients without projects", () => {
    const groups = groupProjectsByClient(
      [project("Site", "Acme"), project("Old", "Acme", { archived: true }), project("Shop", "Globex")],
      [client("Acme"), client("Globex"), client("Initech")]
    );
    expect(groups.map((g) => [g.name, g.projects.map((p) => p.name)])).toEqual([
      ["Acme", ["Site"]],
      ["Globex", ["Shop"]],
      ["Initech", []],
    ]);
  });

  it("hides archived clients, unless they still have an active project", () => {
    const groups = groupProjectsByClient([project("Site", "Acme")], [client("Acme", true), client("Globex", true)]);
    expect(groups.map((g) => g.name)).toEqual(["Acme"]);
  });

  it("keeps a project whose client isn't in the list", () => {
    const groups = groupProjectsByClient([project("A", "Lost"), project("B", "Lost")], []);
    expect(groups).toHaveLength(1);
    expect(groups[0].client).toBeUndefined();
    expect(groups[0].projects).toHaveLength(2);
  });
});

describe("downloads", () => {
  const now = new Date(2026, 0, 15, 12);

  it("covers whole months and years, across a new year", () => {
    expect(getDownloadSpan("all", none, now)).toBeNull();
    expect(getDownloadSpan("last_month", none, now)).toEqual({
      start: new Date(2025, 11, 1),
      end: new Date(2025, 11, 31, 23, 59, 59, 999),
    });
    expect(getDownloadSpan("this_month", none, now)?.end).toEqual(new Date(2026, 0, 31, 23, 59, 59, 999));
    expect(getDownloadSpan("this_year", none, now)?.end).toEqual(new Date(2026, 11, 31, 23, 59, 59, 999));
  });

  // The old dialog stopped at midnight on the last day, so that day was left out.
  it("includes the first and last picked day in local time", () => {
    const days = [
      day("before", new Date(2026, 0, 4, 23, 59)),
      day("first", new Date(2026, 0, 5, 0, 0)),
      day("last", new Date(2026, 0, 9, 17, 30)),
      day("after", new Date(2026, 0, 10, 0, 0)),
    ];
    const span = getDownloadSpan("custom", { from: "2026-01-05", to: "2026-01-09" }, now);
    expect(getDaysInSpan(days, span).map((d) => d.id)).toEqual(["first", "last"]);
    expect(getDaysInSpan(days, null)).toHaveLength(4);
  });

  it("names files by local dates, without slashes from a client's name", () => {
    const span = getDownloadSpan("custom", { from: "2026-01-05", to: "2026-01-09" }, now);
    expect(getDownloadName("csv", span, "")).toBe("timetracker_export_2026-01-05_to_2026-01-09.csv");
    expect(getDownloadName("invoice", null, "Smith / Co")).toBe("invoice_Smith_Co.json");
  });

  it("offers clients found only in tracked time", () => {
    const days = [day("a", now, ["Former name", "Acme"])];
    expect(getInvoiceClients([project("Site", "Acme")], days)).toEqual(["Acme", "Former name"]);
  });
});

describe("getSafeUrl", () => {
  it("only links to http and https", () => {
    expect(getSafeUrl("https://example.com")).toBe("https://example.com/");
    expect(getSafeUrl("javascript:alert(1)")).toBeUndefined();
    expect(getSafeUrl("example")).toBeUndefined();
    expect(getSafeUrl()).toBeUndefined();
  });
});

describe("isNameTaken", () => {
  const items = [project("Site", "Acme"), project("Shop", "Acme", { archived: true })];

  it("ignores case and spaces around the name, and counts archived ones", () => {
    expect(isNameTaken(items, " site ")).toBe(true);
    expect(isNameTaken(items, "SHOP")).toBe(true);
    expect(isNameTaken(items, "Blog")).toBe(false);
  });

  it("lets a project keep its own name", () => {
    expect(isNameTaken(items, "SITE", "Site")).toBe(false);
  });
});
