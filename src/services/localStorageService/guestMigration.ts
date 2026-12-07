// Records which signed-in account this device's guest data was last migrated
// into, so the full guest → cloud migration (several Supabase reads) runs once
// per sign-in instead of on every signed-in app load.
//
// The marker is cleared whenever guest-mode storage may hold data the account
// hasn't seen yet: any guest-mode load (signed out, session expired, "keep a
// copy" sign-out) and any restore of a local backup. The next signed-in load
// then runs the full migration again.
export const GUEST_MIGRATION_MARKER_KEY = "timetracker_guest_migrated_user";

export function isGuestDataMigrated(userId: string | null | undefined): boolean {
	if (!userId) return false;
	try {
		return localStorage.getItem(GUEST_MIGRATION_MARKER_KEY) === userId;
	} catch {
		return false;
	}
}

export function markGuestDataMigrated(userId: string | null | undefined): void {
	if (!userId) return;
	try {
		localStorage.setItem(GUEST_MIGRATION_MARKER_KEY, userId);
	} catch {
		// localStorage unavailable; the next load just migrates again.
	}
}

export function clearGuestMigrationMarker(): void {
	try {
		localStorage.removeItem(GUEST_MIGRATION_MARKER_KEY);
	} catch {
		// localStorage unavailable; nothing to clear.
	}
}
