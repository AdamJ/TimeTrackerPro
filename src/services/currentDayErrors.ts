// Thrown by a data service when a current-day save carries tasks that are
// already archived on the server. That means another device archived this
// day, and the local copy is stale: writing it would pull the archived tasks
// back into the current day (where a Discard would then delete them).
export class CurrentDayArchivedError extends Error {
	readonly archivedTaskIds: string[];

	constructor(archivedTaskIds: string[]) {
		super("This day was already archived on another device.");
		this.name = "CurrentDayArchivedError";
		this.archivedTaskIds = archivedTaskIds;
	}
}

export const isCurrentDayArchivedError = (error: unknown): error is CurrentDayArchivedError =>
	error instanceof CurrentDayArchivedError ||
	(typeof error === "object" && error !== null && (error as { name?: string }).name === "CurrentDayArchivedError");
