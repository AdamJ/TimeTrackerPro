import { DayRecord, Project, Client, TodoItem, PlannedTask, Initiative } from "@/contexts/TimeTrackingContext";
import { Task } from "@/contexts/TimeTrackingContext";
import { TaskCategory } from "@/config/categories";
import { LocalStorageService } from "@/services/localStorageService";
import { SupabaseService } from "@/services/supabaseService";
import { SqlApiService } from "@/services/sqlApiService";

export { STORAGE_KEYS } from "@/services/localStorageService";

// Current day data structure
export interface CurrentDayData {
	isDayStarted: boolean;
	dayStartTime: Date | null;
	currentTask: Task | null;
	tasks: Task[];
}

// Data service interface
export interface DataService {
	// Current day operations
	saveCurrentDay: (data: CurrentDayData) => Promise<void>;
	getCurrentDay: () => Promise<CurrentDayData | null>;

	// Archived days operations
	saveArchivedDays: (days: DayRecord[]) => Promise<void>;
	getArchivedDays: () => Promise<DayRecord[]>;
	/**
	 * Days that started at or after `since`. Only for backends whose saves accept
	 * part of the archive: the others replace the whole list, so they leave this out
	 * and the app loads every day.
	 */
	getRecentArchivedDays?: (since: Date) => Promise<DayRecord[]>;
	/** `updatedDay` is the same object the app keeps afterwards, so later saves know it's stored. */
	updateArchivedDay: (id: string, updates: Partial<DayRecord>, updatedDay?: DayRecord) => Promise<void>;
	deleteArchivedDay: (id: string) => Promise<void>;

	// Projects operations
	saveProjects: (projects: Project[]) => Promise<void>;
	getProjects: () => Promise<Project[]>;
	deleteProject: (id: string) => Promise<void>;

	// Clients operations
	saveClients: (clients: Client[]) => Promise<void>;
	getClients: () => Promise<Client[]>;
	upsertClient: (client: Client) => Promise<void>;

	// Categories operations
	saveCategories: (categories: TaskCategory[]) => Promise<void>;
	getCategories: () => Promise<TaskCategory[]>;
	deleteCategory: (id: string) => Promise<void>;

	// Todo items operations
	saveTodos: (todos: TodoItem[]) => Promise<void>;
	getTodos: () => Promise<TodoItem[]>;
	deleteTodo: (id: string) => Promise<void>;

	// Planned tasks operations
	// `tasks` is the whole board: some backends treat rows missing from it as deleted.
	// To save only what changed, use upsertPlannedTasks.
	savePlannedTasks: (tasks: PlannedTask[]) => Promise<void>;
	// Saves just these tasks and leaves the rest of the board alone.
	upsertPlannedTasks: (tasks: PlannedTask[]) => Promise<void>;
	getPlannedTasks: () => Promise<PlannedTask[]>;
	upsertPlannedTask: (task: PlannedTask) => Promise<void>;
	deletePlannedTask: (id: string) => Promise<void>;

	// Initiatives operations
	saveInitiatives: (initiatives: Initiative[]) => Promise<void>;
	getInitiatives: () => Promise<Initiative[]>;
	upsertInitiative: (initiative: Initiative) => Promise<void>;
	deleteInitiative: (id: string) => Promise<void>;

	// Migration operations
	// Full guest → account migration. Costs several backend reads, so the
	// context runs it once per sign-in, not on every signed-in load.
	migrateFromLocalStorage: () => Promise<boolean>;
	// Signed-in loads after that: upload only the localStorage crash copy of the
	// current day (written on beforeunload / quit-flush) when it holds more tasks
	// than the server day the load already read. No extra reads.
	recoverLocalCurrentDay: (serverCurrentDay: CurrentDayData | null) => Promise<boolean>;
	migrateToLocalStorage: () => Promise<void>;
}

// Factory function to get the appropriate service
export const createDataService = (isAuthenticated: boolean): DataService => {
	// Self-hosted SQL backend opt-in — takes precedence over Supabase/localStorage
	// when explicitly configured, but never affects existing deployments.
	if (import.meta.env.VITE_DATA_BACKEND === "sql") {
		return new SqlApiService();
	}
	return isAuthenticated ? new SupabaseService() : new LocalStorageService();
};
