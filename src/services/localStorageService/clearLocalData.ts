import { STORAGE_KEYS } from "@/services/localStorageService/constants";

const REPORT_SUMMARY_PREFIX = "ttp_report_";
let reportClears = 0;
export const SUPABASE_API_CACHE = "supabase-api-cache";

// Removes the saved Weekly Reports and their notes. Runs on every sign-out,
// whether or not the user keeps a copy of their time-tracking data.
export function clearSavedReports(): void {
	reportClears++;
	try {
		Object.keys(localStorage)
			.filter((key) => key.startsWith(REPORT_SUMMARY_PREFIX))
			.forEach((key) => localStorage.removeItem(key));
	} catch {
		// Storage is unavailable, so nothing was kept.
	}
}

// How often reports were cleared since the app opened. A report page that
// opened before the last clear must not save again (a report still being
// written, an edit saved on leaving, Undo after deleting).
export const getReportClears = () => reportClears;

// Removes every piece of the user's time-tracking data from this device:
// the entity blobs, their schema-mismatch backups (`<key>_v<n>_backup_<ts>`),
// and saved AI report summaries. UI preferences (board view, notification
// toggle, updater backoff) are left alone because they hold no personal data.
export function clearLocalAppData(): void {
	const dataKeys = Object.values(STORAGE_KEYS);
	const toRemove: string[] = [];

	for (let i = 0; i < localStorage.length; i++) {
		const key = localStorage.key(i);
		if (!key) continue;
		const isDataKey = dataKeys.some((dataKey) => key === dataKey || key.startsWith(`${dataKey}_v`));
		if (isDataKey || key.startsWith(REPORT_SUMMARY_PREFIX)) {
			toRemove.push(key);
		}
	}

	for (const key of toRemove) {
		localStorage.removeItem(key);
	}
}

// Drops the legacy service-worker cache of Supabase API responses. Earlier
// builds cached authenticated REST/auth GETs here; the rule is gone but caches
// already on disk persist until explicitly deleted.
export async function clearSupabaseResponseCache(): Promise<void> {
	if (typeof caches === "undefined") return;
	try {
		await caches.delete(SUPABASE_API_CACHE);
	} catch {
		// Cache Storage can be unavailable (private mode, some webviews); nothing to clear.
	}
}

// "Delete everything" without an account: this device's data, preferences, and
// desktop backups, then a fresh start. Leaving the page saves the open day from
// memory, so storage is cleared again after those saves have run.
export async function eraseThisDevice(): Promise<{ ok: boolean; error?: string }> {
	const backups = await window.electronAPI?.clearBackups();
	if (backups && !backups.ok) return backups;
	const clear = () => localStorage.clear();
	clear();
	window.addEventListener("beforeunload", clear);
	window.addEventListener("pagehide", clear);
	document.addEventListener("visibilitychange", clear);
	window.location.replace(window.location.pathname);
	return { ok: true };
}
