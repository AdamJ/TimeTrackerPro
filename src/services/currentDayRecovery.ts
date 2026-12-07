import type { CurrentDayData } from "@/services/dataService";

// The crash copy is worth uploading only if it is a real day and the server
// has no day or fewer tasks. Same rule the full migration applies when the
// account already has data.
export function shouldRecoverLocalCurrentDay(
	local: CurrentDayData | null,
	server: CurrentDayData | null
): local is CurrentDayData {
	if (!local || (local.tasks.length === 0 && !local.isDayStarted)) return false;
	return !server || local.tasks.length > server.tasks.length;
}
