import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { clearLocalAppData, clearSavedReports, clearSupabaseResponseCache, eraseThisDevice, SUPABASE_API_CACHE } from "@/services/localStorageService/clearLocalData";
import { STORAGE_KEYS } from "@/services/localStorageService/constants";

describe("clearLocalAppData", () => {
	beforeEach(() => {
		localStorage.clear();
	});

	it("removes entity blobs, their backups and saved report summaries", () => {
		localStorage.setItem(STORAGE_KEYS.PROJECTS, "{}");
		localStorage.setItem(STORAGE_KEYS.CLIENTS, "{}");
		localStorage.setItem(`${STORAGE_KEYS.ARCHIVED_DAYS}_v0_backup_123`, "{}");
		localStorage.setItem("ttp_report_2026-11-08_professional", "{}");

		clearLocalAppData();

		expect(localStorage.length).toBe(0);
	});

	it("keeps UI preferences", () => {
		localStorage.setItem("timetracker_task_board_view", "{}");
		localStorage.setItem("timetracker_background_notifications_enabled", "true");
		localStorage.setItem(STORAGE_KEYS.TODOS, "{}");

		clearLocalAppData();

		expect(localStorage.getItem("timetracker_task_board_view")).toBe("{}");
		expect(localStorage.getItem("timetracker_background_notifications_enabled")).toBe("true");
		expect(localStorage.getItem(STORAGE_KEYS.TODOS)).toBeNull();
	});
});

describe("clearSavedReports", () => {
	it("removes reports and notes and leaves a kept copy of the data alone", () => {
		localStorage.clear();
		localStorage.setItem(STORAGE_KEYS.PROJECTS, "{}");
		localStorage.setItem("ttp_report_2026-12-13_client", "{}");
		localStorage.setItem("ttp_report_2026-12-13_Site_report", "{}");
		localStorage.setItem("ttp_report_notes_2026-12-13", "Shipped");

		clearSavedReports();

		expect(Object.keys(localStorage)).toEqual([STORAGE_KEYS.PROJECTS]);
	});
});

describe("eraseThisDevice", () => {
	afterEach(() => {
		delete window.electronAPI;
		localStorage.clear();
	});

	it("deletes nothing when the desktop backups can't be deleted", async () => {
		localStorage.setItem(STORAGE_KEYS.PROJECTS, "{}");
		window.electronAPI = { clearBackups: async () => ({ ok: false, error: "locked" }) } as unknown as Window["electronAPI"];

		expect(await eraseThisDevice()).toEqual({ ok: false, error: "locked" });
		expect(localStorage.getItem(STORAGE_KEYS.PROJECTS)).toBe("{}");
	});

	// The app writes the open day on beforeunload, which used to bring it back.
	it("also removes what the app saves while the page is closing", async () => {
		localStorage.setItem(STORAGE_KEYS.PROJECTS, "{}");
		const saveOpenDay = () => localStorage.setItem(STORAGE_KEYS.CURRENT_DAY, "{}");
		window.addEventListener("beforeunload", saveOpenDay);

		expect(await eraseThisDevice()).toEqual({ ok: true });
		window.dispatchEvent(new Event("beforeunload"));
		window.removeEventListener("beforeunload", saveOpenDay);

		expect(localStorage).toHaveLength(0);
	});
});

describe("clearSupabaseResponseCache", () => {
	it("deletes the legacy Supabase response cache", async () => {
		const deleteCache = vi.fn(async () => true);
		vi.stubGlobal("caches", { delete: deleteCache });

		await clearSupabaseResponseCache();

		expect(deleteCache).toHaveBeenCalledWith(SUPABASE_API_CACHE);
		vi.unstubAllGlobals();
	});

	it("does nothing when Cache Storage is unavailable", async () => {
		vi.stubGlobal("caches", undefined);
		await expect(clearSupabaseResponseCache()).resolves.toBeUndefined();
		vi.unstubAllGlobals();
	});
});
