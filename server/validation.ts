// Lightweight shape validation for request bodies. The repositories map
// explicit fields, so this is not mass-assignment protection; it stops
// malformed bodies (null, wrong types, missing ids) from reaching the DB
// and surfacing as opaque 500s.

export class ValidationError extends Error {
	constructor(message: string) {
		super(message);
		this.name = "ValidationError";
	}
}

function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === "object" && value !== null && !Array.isArray(value);
}

function requireId(record: Record<string, unknown>, label: string): string {
	const id = record.id;
	if (typeof id !== "string" || id.trim() === "") {
		throw new ValidationError(`${label} must have a non-empty string id`);
	}
	return id;
}

function requireTaskArray(value: unknown, label: string): void {
	if (!Array.isArray(value)) throw new ValidationError(`${label} must be an array`);
	for (const task of value) {
		if (!isRecord(task)) throw new ValidationError(`${label} entries must be objects`);
		requireId(task, `${label} entry`);
	}
}

/** Bulk save: body must be an array of records, each with a non-empty string id. */
export function validateEntityArray(body: unknown, label: string): void {
	if (!Array.isArray(body)) throw new ValidationError(`${label} must be an array`);
	for (const entry of body) {
		if (!isRecord(entry)) throw new ValidationError(`${label} entries must be objects`);
		requireId(entry, `${label} entry`);
	}
}

/** Bulk save of day records: array of records with ids and a tasks array of task records. */
export function validateArchivedDays(body: unknown): void {
	if (!Array.isArray(body)) throw new ValidationError("Archived days must be an array");
	for (const entry of body) {
		if (!isRecord(entry)) throw new ValidationError("Archived day entries must be objects");
		requireId(entry, "Archived day entry");
		if (entry.tasks !== undefined) requireTaskArray(entry.tasks, "tasks");
	}
}

/** Single-entity upsert: body id must be present and match the :id path segment. */
export function validateUpsert(body: unknown, pathId: string, label: string): void {
	if (!isRecord(body)) throw new ValidationError(`${label} must be an object`);
	if (requireId(body, label) !== pathId) {
		throw new ValidationError(`${label} id does not match the path id`);
	}
}

/** PATCH of one archived day: partial record, tasks (when present) must be valid. */
export function validateArchivedDayUpdate(body: unknown): void {
	if (!isRecord(body)) throw new ValidationError("Archived day update must be an object");
	if (body.tasks !== undefined) requireTaskArray(body.tasks, "tasks");
	if (body.totalDuration !== undefined && typeof body.totalDuration !== "number") {
		throw new ValidationError("totalDuration must be a number");
	}
}

/** Current-day save: record with a tasks array (when present) and boolean isDayStarted. */
export function validateCurrentDay(body: unknown): void {
	if (!isRecord(body)) throw new ValidationError("Current day must be an object");
	if (body.tasks !== undefined) requireTaskArray(body.tasks, "tasks");
	if (body.isDayStarted !== undefined && typeof body.isDayStarted !== "boolean") {
		throw new ValidationError("isDayStarted must be a boolean");
	}
	if (body.currentTask !== undefined && body.currentTask !== null && !isRecord(body.currentTask)) {
		throw new ValidationError("currentTask must be an object or null");
	}
}
