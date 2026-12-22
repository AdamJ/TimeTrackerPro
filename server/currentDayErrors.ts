// Thrown by saveCurrentDay when an incoming task id is already archived.
// Task ids survive archiving (the row flips to is_current = false), so an
// incoming archived id means another device archived this day and the local
// copy is stale: writing it would pull the archived task back into the
// current day, where a Discard would then delete it. Mirrors the client-side
// CurrentDayArchivedError in src/services/currentDayErrors.ts.
export class CurrentDayArchivedError extends Error {
	readonly archivedTaskIds: string[];

	constructor(archivedTaskIds: string[]) {
		super("This day was already archived on another device.");
		this.name = "CurrentDayArchivedError";
		this.archivedTaskIds = archivedTaskIds;
	}
}
