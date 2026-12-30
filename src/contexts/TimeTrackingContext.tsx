import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  useMemo,
  useRef
} from 'react';
import { DEFAULT_CATEGORIES, TaskCategory } from '@/config/categories';
import { DEFAULT_PROJECTS, ProjectCategory } from '@/config/projects';
import { useAuth } from '@/hooks/useAuth';
import { createDataService, DataService } from '@/services/dataService';
import { toast } from '@/hooks/use-toast';
import {
  getHoursWorkedForDay as calcHoursWorkedForDay,
  getRevenueForDay as calcRevenueForDay,
  getBillableHoursForDay as calcBillableHoursForDay,
  getNonBillableHoursForDay as calcNonBillableHoursForDay,
  getTotalHoursForPeriod as calcTotalHoursForPeriod,
  getRevenueForPeriod as calcRevenueForPeriod,
  getTotalDayDuration as calcTotalDayDuration
} from '@/utils/calculationUtils';
import {
  exportToCSV as utilExportToCSV,
  exportToJSON as utilExportToJSON,
  generateInvoiceData as utilGenerateInvoiceData,
  parseCSVImport
} from '@/utils/exportUtils';
import { parseTaskChecklist } from '@/utils/checklistUtils';
import { roundToNearest15Minutes, formatDate, elapsedMs } from '@/utils/timeUtil';
import { SCHEMA_VERSION } from '@/services/localStorageService';
import { clearLocalAppData } from '@/services/localStorageService/clearLocalData';
import { renameReportProject } from '@/hooks/useReportStorage';
import {
  clearGuestMigrationMarker,
  isGuestDataMigrated,
  markGuestDataMigrated
} from '@/services/localStorageService/guestMigration';
import { useElectronBackup } from '@/hooks/useElectronBackup';
import { isCurrentDayArchivedError } from '@/services/currentDayErrors';
import { shouldRecoverLocalCurrentDay } from '@/services/currentDayRecovery';
import { getCurrentDay as getLocalCurrentDay } from '@/services/localStorageService/currentDay';
import type { CurrentDayData } from '@/services/dataService';

export interface Task {
  id: string;
  title: string;
  description?: string;
  startTime: Date;
  endTime?: Date;
  duration?: number; // in milliseconds
  project?: string;
  client?: string;
  category?: string;
  insertedAt?: Date; // When task was first created in database
  updatedAt?: Date; // When task was last modified in database
}

export interface DayRecord {
  id: string;
  date: string;
  tasks: Task[];
  totalDuration: number;
  startTime: Date;
  endTime: Date;
  notes?: string;
  insertedAt?: Date; // When day was first archived in database
  updatedAt?: Date; // When day was last modified in database
}

export interface Project {
  id: string;
  name: string;
  client: string;
  hourlyRate?: number;
  color?: string;
  isBillable?: boolean;
  archived?: boolean;
}

export interface Client {
  id: string;
  name: string;
  archived: boolean;
  createdAt: string; // ISO string
  addressStreet?: string;
  addressCity?: string;
  addressState?: string;
  addressZip?: string;
  addressCountry?: string;
  contactName?: string;
  contactEmail?: string;
  contactWebsite?: string;
}

export type InitiativeStatus = "not_started" | "in_progress" | "on_hold" | "blocked" | "done" | "cancelled";
export type InitiativeDeadlineType = "date" | "quarter";

export interface Initiative {
  id: string;
  projectId: string;
  name: string;
  goal: string;
  status: InitiativeStatus;
  startDate?: string;         // "YYYY-MM-DD"; optional, falls back to createdAt when unset
  deadlineType: InitiativeDeadlineType;
  deadlineDate?: string;      // ISO date string; set when deadlineType === "date"
  deadlineQuarter?: number;   // 1-4; set when deadlineType === "quarter"
  deadlineYear?: number;      // set when deadlineType === "quarter"
  createdAt: string;
  updatedAt: string;
}

/** Not started unless it says otherwise. */
export type NewInitiative = Omit<Initiative, "id" | "status" | "createdAt" | "updatedAt"> &
  Partial<Pick<Initiative, "status">>;

export interface TodoItem {
  id: string;
  text: string;
  completed: boolean;
  createdAt: string;    // ISO string
  completedAt?: string; // ISO string — set when toggled to done, cleared when toggled back
}

export type PlannedTaskStatus = "todo" | "in_progress" | "done" | "blocked";

export interface PlannedTaskTimeEntry {
  taskId: string;   // id of the timed Task created via "Pull to Day" or "Add to Day"
  duration: number; // milliseconds; 0 while the task is still running
  date: string;     // YYYY-MM-DD of the session
}

export interface PlannedTask {
  id: string;
  title: string;
  description?: string;
  status: PlannedTaskStatus;
  project?: string;
  client?: string;
  category?: string;
  priority: number;                     // integer sort order within column; lower = higher; default 0
  linkedTaskId?: string;                // id of the first timed Task (legacy/display only)
  initiativeId?: string;                // planning Initiative this task counts toward (same project)
  timeEntries: PlannedTaskTimeEntry[];  // full history of linked task sessions
  timeSpent: number;                    // denormalized total milliseconds worked
  createdAt: string;                    // ISO string
  updatedAt: string;                    // ISO string
}

export interface PlannedTaskChange {
  id: string;
  updates: Partial<Pick<PlannedTask, "status" | "project" | "client" | "category" | "initiativeId">>;
}

export interface TimeEntry {
  id: string;
  date: string;
  project: string;
  client: string;
  description: string;
  duration: number;
  hourlyRate?: number;
}

export interface InvoiceData {
  client: string;
  period: { startDate: Date; endDate: Date };
  projects: { [key: string]: { hours: number; rate: number; amount: number } };
  summary: {
    totalHours: number;
    totalAmount: number;
  };
  tasks: (Task & { dayId: string; dayDate: string; dailySummary: string })[];
  dailySummaries: { [dayId: string]: { date: string; summary: string } };
}

interface TimeTrackingContextType {
  // Loading state
  loading: boolean;
  /** The data couldn't be read. What's in memory isn't the user's, so nothing is saved until a retry works. */
  loadFailed: boolean;
  retryLoad: () => void;

  // Current day state
  isDayStarted: boolean;
  dayStartTime: Date | null;
  currentTask: Task | null;
  tasks: Task[];

  // Sync state - manual sync only
  isSyncing: boolean;
  lastSyncTime: Date | null;
  hasUnsavedChanges: boolean;
  refreshFromDatabase: () => void;
  forceSyncToDatabase: () => Promise<boolean>; // Manual sync function; resolves false on any save failure

  // Archive state
  archivedDays: DayRecord[];
  /** Days before this aren't in `archivedDays` yet. Null once every day is. */
  archiveSince: Date | null;
  /** Reads the days before `archiveSince`, once. Resolves to every day, or null when the read failed. */
  loadFullArchive: () => Promise<DayRecord[] | null>;

  // Todo items
  todoItems: TodoItem[];
  addTodoItem: (text: string) => void;
  toggleTodoItem: (id: string) => void;
  deleteTodoItem: (id: string) => void;
  clearCompletedTodos: () => void;

  // Projects and clients
  projects: Project[];
  clients: Client[];

  // Categories
  categories: TaskCategory[];

  // Stale day detection
  isDayStale: boolean;

  // Actions
  startDay: (startDateTime?: Date) => void;
  endDay: (endDateTime?: Date) => void;
  discardDay: () => Promise<void>;
  startNewTask: (
    title: string,
    description?: string,
    project?: string,
    client?: string,
    category?: string
  ) => string;
  updateTask: (taskId: string, updates: Partial<Task>) => void;
  deleteTask: (taskId: string) => void;
  reopenTask: (taskId: string) => void;
  postDay: (notes?: string) => void;

  // Project management
  addProject: (project: Omit<Project, 'id'>) => Project;
  /** A new name also goes to the project's past, open, and board tasks. Save with forceSyncToDatabase. */
  updateProject: (projectId: string, updates: Partial<Project>) => void;
  deleteProject: (projectId: string) => void;
  restoreDeletedProject: (project: Project) => void;
  resetProjectsToDefaults: () => void;
  archiveProject: (projectId: string) => void;
  restoreProject: (projectId: string) => void;

  // Client management
  addClient: (data: { name: string; addressStreet?: string; addressCity?: string; addressState?: string; addressZip?: string; addressCountry?: string; contactName?: string; contactEmail?: string; contactWebsite?: string }) => Client | null;
  updateClient: (id: string, data: Partial<Omit<Client, "id" | "createdAt" | "archived">>) => Client | null;
  /** Gives a client's projects and tasks its new name. True when there is something to save with forceSyncToDatabase. */
  renameClientEverywhere: (from: string, to: string) => boolean;
  archiveClient: (clientId: string) => string | null;
  restoreClient: (clientId: string) => void;
  /** Both resolve to false when the save failed. */
  persistClients: () => Promise<boolean>;
  persistClient: (client: Client) => Promise<boolean>;

  // Category management
  addCategory: (category: Omit<TaskCategory, 'id'>) => void;
  updateCategory: (categoryId: string, updates: Partial<TaskCategory>) => void;
  deleteCategory: (categoryId: string) => void;
  restoreDeletedCategory: (category: TaskCategory) => void;

  generateInvoiceData: (
    clientName: string,
    startDate: Date,
    endDate: Date
  ) => InvoiceData;
  adjustTaskTime: (taskId: string, startTime: Date, endTime?: Date, updates?: Partial<Task>) => void;

  // Archive management
  updateArchivedDay: (dayId: string, updates: Partial<DayRecord>) => void;
  deleteArchivedDay: (dayId: string) => void;
  restoreArchivedDay: (dayId: string) => void;
  restoreDeletedArchivedDay: (day: DayRecord) => Promise<void>;
  addBackdatedDay: (day: DayRecord) => Promise<void>;
  addTaskToArchivedDay: (dayId: string, task: Task) => Promise<void>;

  // Export functions
  exportToCSV: (startDate?: Date, endDate?: Date) => string;
  exportToJSON: (startDate?: Date, endDate?: Date) => string;
  importFromCSV: (
    csvContent: string
  ) => Promise<{ success: boolean; message: string; importedCount: number }>;
  // generateInvoiceData: (clientName: string, startDate: Date, endDate: Date) => any;

  // Planned tasks (kanban board)
  plannedTasks: PlannedTask[];
  /** `status` defaults to "todo"; the Task board passes the column the task was added from. */
  addPlannedTask: (data: Omit<PlannedTask, "id" | "createdAt" | "updatedAt" | "status" | "timeEntries" | "timeSpent" | "priority"> & { status?: PlannedTaskStatus; priority?: number }) => void;
  updatePlannedTask: (id: string, updates: Partial<PlannedTask>) => void;
  /** Bulk edit: applies each change, saves in one batch, and returns the changed tasks as they were before. */
  updatePlannedTasks: (changes: PlannedTaskChange[]) => PlannedTask[];
  deletePlannedTask: (id: string) => void;
  restoreDeletedPlannedTask: (task: PlannedTask) => void;
  movePlannedTask: (id: string, status: PlannedTaskStatus) => void;
  pullPlannedTaskToDay: (id: string) => void;
  addPlannedTaskToDay: (id: string) => void;
  startDayAndPullPlannedTask: (id: string) => void;

  // Initiatives (planning view)
  initiatives: Initiative[];
  addInitiative: (data: NewInitiative) => Initiative;
  updateInitiative: (id: string, updates: Partial<Initiative>) => Initiative | null;
  deleteInitiative: (id: string) => void;
  restoreDeletedInitiative: (initiative: Initiative) => void;

  // Calculated values
  getTotalHoursForPeriod: (startDate: Date, endDate: Date) => number;
  getRevenueForPeriod: (startDate: Date, endDate: Date) => number;
  getHoursWorkedForDay: (day: DayRecord) => number;
  getRevenueForDay: (day: DayRecord) => number;
  getBillableHoursForDay: (day: DayRecord) => number;
  getNonBillableHoursForDay: (day: DayRecord) => number;
}

const TimeTrackingContext = createContext<TimeTrackingContextType | undefined>(
  undefined
);

export { TimeTrackingContext };

const STORAGE_KEYS = {
  CURRENT_DAY: 'timetracker_current_day',
  ARCHIVED_DAYS: 'timetracker_archived_days',
  PROJECTS: 'timetracker_projects',
  CATEGORIES: 'timetracker_categories',
  CLIENTS: 'timetracker_clients'
};

// Board tasks saved before these fields existed. The rest are kept as they are,
// since a copy would count as changed (see SavedRows).
const withTimeFields = (task: PlannedTask): PlannedTask =>
  task.timeEntries && task.timeSpent !== undefined
    ? task
    : { ...task, timeEntries: task.timeEntries ?? [], timeSpent: task.timeSpent ?? 0 };

/** Whether two copies of the open day hold the same work. */
const isSameDay = (a: CurrentDayData, b: CurrentDayData): boolean => {
  const summarize = (day: CurrentDayData) =>
    JSON.stringify([
      day.dayStartTime,
      day.currentTask?.id ?? null,
      day.tasks
        .map(t => [
          t.id, t.title, t.description || null, t.startTime, t.endTime ?? null, t.duration || null,
          t.project || null, t.client || null, t.category || null
        ])
        .sort((x, y) => String(x[0]).localeCompare(String(y[0])))
    ]);
  return summarize(a) === summarize(b);
};

const EMPTY_CURRENT_DAY: CurrentDayData = {
  isDayStarted: false,
  dayStartTime: null,
  currentTask: null,
  tasks: []
};

// Signed-in mode keeps a crash copy of the current day in localStorage, and the
// next load uploads it if it holds more tasks than the server. Once a day is
// archived or discarded, that copy must be cleared too, or it can bring the day
// back as a stale "unfinished day".
const writeLocalCurrentDayCopy = (state: CurrentDayData) => {
  try {
    localStorage.setItem(
      STORAGE_KEYS.CURRENT_DAY,
      JSON.stringify({ ...state, _v: SCHEMA_VERSION })
    );
  } catch {
    // localStorage unavailable (quota exceeded, private mode); best effort only.
  }
};

// Enough for the Dashboard's week and last week's report, which starts at most 13 days ago.
const ARCHIVE_WINDOW_DAYS = 14;

/** Local midnight, 14 days back. */
const getArchiveWindowStart = (now = new Date()): Date =>
  new Date(now.getFullYear(), now.getMonth(), now.getDate() - ARCHIVE_WINDOW_DAYS);

// How often returning to the app may re-check the current day against the
// server while a day is open. Keeps Supabase reads to one pair per resume at most.
const RESUME_RECONCILE_INTERVAL_MS = 30_000;

type ReconcileResult = 'unchanged' | 'adopted-remote' | 'kept-local' | 'failed';

// Convert ProjectCategory to Project by adding an id
const convertDefaultProjects = (
  defaultProjects: ProjectCategory[]
): Project[] => {
  return defaultProjects.map((project, index) => ({
    ...project,
    id: `default-${index}-${project.name.toLowerCase().replace(/\s+/g, '-')}`
  }));
};

export const TimeTrackingProvider: React.FC<{ children: React.ReactNode }> = ({
  children
}) => {
  const { isAuthenticated, loading: authLoading, user, shouldKeepLocalCopy, setBeforeSignOut, setOnSignOutFailed } = useAuth();
  const [dataService, setDataService] = useState<DataService | null>(null);
  // Tracks previous auth state for logout detection; ref avoids triggering rerenders.
  const prevAuthRef = useRef<boolean | null>(null);
  // Read by loadData, whose effect only re-runs when the data service changes.
  const userIdRef = useRef<string | null>(null);
  userIdRef.current = user?.id ?? null;
  const [isDayStarted, setIsDayStarted] = useState(false);
  const [dayStartTime, setDayStartTime] = useState<Date | null>(null);
  const [currentTask, setCurrentTask] = useState<Task | null>(null);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [archivedDays, setArchivedDays] = useState<DayRecord[]>([]);
  const [projects, setProjects] = useState<Project[]>(
    convertDefaultProjects(DEFAULT_PROJECTS)
  );
  const [clients, setClients] = useState<Client[]>([]);
  const [categories, setCategories] = useState<TaskCategory[]>([]);
  const [todoItems, setTodoItems] = useState<TodoItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);
  const [loadAttempt, setLoadAttempt] = useState(0);
  const retryLoad = useCallback(() => setLoadAttempt(attempt => attempt + 1), []);
  // The service whose data is in memory. While it isn't the current one (still
  // loading, or the load failed), saving would replace real data with an empty day.
  const loadedServiceRef = useRef<DataService | null>(null);
  // The newest day handed to saveDay, and whether the last try to save it failed.
  const lastDayRef = useRef<CurrentDayData>(EMPTY_CURRENT_DAY);
  const isDayUnsavedRef = useRef(false);
  const pendingDaySavesRef = useRef(0);
  const areInitiativesReadRef = useRef(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [lastSyncTime, setLastSyncTime] = useState<Date | null>(null);
  // Everything but the open day, which saves itself and has its own flag.
  const [hasOtherUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const [isDayUnsaved, setIsDayUnsaved] = useState(false);
  const hasUnsavedChanges = hasOtherUnsavedChanges || isDayUnsaved;
  const [plannedTasks, setPlannedTasks] = useState<PlannedTask[]>([]);
  const [initiatives, setInitiatives] = useState<Initiative[]>([]);

  const currentAuthStateRef = useRef<boolean>(false); // Track current auth state without triggering re-renders

  // Ref-based access to dataService for todo save effect (avoids adding dataService
  // to todo callback deps, which would invalidate them on every auth change).
  const dataServiceRef = useRef<DataService | null>(null);
  // Guards against saving todos/planned tasks during the initial data load.
  const todoLoadedRef = useRef(false);
  const plannedLoadedRef = useRef(false);
  const initiativesLoadedRef = useRef(false);
  // Tracks current plannedTasks for use in callbacks without closing over state.
  const plannedTasksRef = useRef<PlannedTask[]>([]);
  const initiativesRef = useRef<Initiative[]>([]);
  // Mirrors the latest projects list so forceSyncToDatabase() saves fresh data
  // even when called immediately after a mutation (before React re-renders).
  const projectsRef = useRef<Project[]>(convertDefaultProjects(DEFAULT_PROJECTS));
  // Mirrors the latest clients list so persistClients() saves fresh data
  // without depending on render-time closures. Updated synchronously by every
  // client mutation (and at load) so a save fired immediately after a mutation
  // still sees the change.
  const clientsRef = useRef<Client[]>([]);
  // Mirrors the archive for the same reason: a rename changes archived tasks and
  // is saved right away, before React re-renders.
  const archivedDaysRef = useRef<DayRecord[]>([]);
  useEffect(() => {
    archivedDaysRef.current = archivedDays;
  }, [archivedDays]);
  const [archiveSince, setArchiveSince] = useState<Date | null>(null);
  const archiveSinceRef = useRef<Date | null>(null);
  const fullArchiveReadRef = useRef<{ service: DataService; read: Promise<DayRecord[] | null> } | null>(null);
  // Same for categories. Saving right after an edit used to send the list from
  // before it, so the edit was gone on the next load.
  const categoriesRef = useRef<TaskCategory[]>([]);
  useEffect(() => {
    categoriesRef.current = categories;
  }, [categories]);

  // Set when the cloud → localStorage copy already ran before a user-initiated
  // sign-out, so the logout transition below doesn't retry it without a session.
  const migratedBeforeSignOutRef = useRef(false);
  // useElectronBackup() is called further down, so the logout transition and
  // loadData reach its functions through refs (filled in right after the call).
  const clearDiskBackupsRef = useRef<(() => Promise<{ ok: boolean; error?: string }>) | null>(null);
  const resumeBackupsRef = useRef<(() => void) | null>(null);
  // The guest-mode service created after "Remove from this device". Its first
  // load resets in-memory state and then lets disk backups resume.
  const removalReloadServiceRef = useRef<DataService | null>(null);

  // Initialize data service when auth state changes.
  // On logout: run migrateToLocalStorage BEFORE setDataService so that loadData()
  // (which fires when dataService changes) reads the freshly-written localStorage
  // snapshot instead of racing against the migration write.
  useEffect(() => {
    if (authLoading) return;

    const handleAuthChange = async () => {
      const wasAuthenticated = prevAuthRef.current;

      if (wasAuthenticated === true && !isAuthenticated) {
        const keepLocalCopy = shouldKeepLocalCopy?.() ?? true;
        const currentService = dataServiceRef.current;
        if (!keepLocalCopy) {
          // User chose "Remove my data from this device" at sign-out.
          clearLocalAppData();
          // Retry the disk-backup delete in case the pre-sign-out attempt
          // failed or ran out of time.
          const cleared = await clearDiskBackupsRef.current?.();
          if (cleared && !cleared.ok) {
            console.error('❌ Could not delete desktop backups:', cleared.error);
            toast({
              title: "Couldn't delete desktop backups",
              description: "Your data was removed from the app, but backup files may remain on this device. Sign in and out again to retry.",
              variant: "destructive"
            });
          }
        } else if (migratedBeforeSignOutRef.current) {
          // Already copied while the session was valid (user-initiated sign-out).
        } else if (currentService) {
          // Sign-out the user didn't start (e.g. session expiry): best effort,
          // since the session may already be gone.
          try {
            await currentService.migrateToLocalStorage();
          } catch (error) {
            console.warn('⚠️ Could not copy account data to this device after the session ended:', error);
          }
        }
        migratedBeforeSignOutRef.current = false;
      }

      // Switch to the appropriate service (after migration on logout).
      const service = createDataService(isAuthenticated);
      if (wasAuthenticated === true && !isAuthenticated && !(shouldKeepLocalCopy?.() ?? true)) {
        removalReloadServiceRef.current = service;
      }
      setDataService(service);
      dataServiceRef.current = service;
      currentAuthStateRef.current = isAuthenticated;
      prevAuthRef.current = isAuthenticated;
    };

    handleAuthChange();
  }, [isAuthenticated, authLoading, shouldKeepLocalCopy]);

  // Load data when data service is available
  useEffect(() => {
    const loadData = async () => {
      if (!dataService) return;

      // Block mutations from firing against the new service until load completes.
      todoLoadedRef.current = false;
      plannedLoadedRef.current = false;
      initiativesLoadedRef.current = false;
      loadedServiceRef.current = null;
      isDayUnsavedRef.current = false;
      setIsDayUnsaved(false);
      setHasUnsavedChanges(false);
      setLoading(true);
      setLoadFailed(false);
      const isRemovalReload = removalReloadServiceRef.current === dataService;
      if (isRemovalReload) {
        // Storage was just wiped. Drop everything the signed-out account left
        // in memory before any await, so a load that fails partway can't leave
        // old data behind for the next save or backup.
        const defaultProjects = convertDefaultProjects(DEFAULT_PROJECTS);
        setIsDayStarted(false);
        setDayStartTime(null);
        setTasks([]);
        setCurrentTask(null);
        setArchivedDays([]);
        setProjects(defaultProjects);
        projectsRef.current = defaultProjects;
        setClients([]);
        clientsRef.current = [];
        setCategories(DEFAULT_CATEGORIES);
        setTodoItems([]);
        setPlannedTasks([]);
        plannedTasksRef.current = [];
        setInitiatives([]);
        initiativesRef.current = [];
      }
      try {
        // Load current day
        const showDay = (day: CurrentDayData | null) => {
          if (!day) return;
          setIsDayStarted(day.isDayStarted);
          setDayStartTime(day.dayStartTime);
          setTasks(day.tasks);
          setCurrentTask(day.currentTask);
        };
        // Sent together, since waiting for each in turn made opening the app slow.
        const since = dataService.getRecentArchivedDays ? getArchiveWindowStart() : null;
        areInitiativesReadRef.current = false;
        const [
          currentDay,
          archived,
          loadedProjects,
          loadedClients,
          loadedCategories,
          loadedTodos,
          rawPlannedTasks,
          loadedInitiatives
        ] = await Promise.all([
          dataService.getCurrentDay(),
          since && dataService.getRecentArchivedDays
            ? dataService.getRecentArchivedDays(since)
            : dataService.getArchivedDays(),
          dataService.getProjects(),
          dataService.getClients(),
          dataService.getCategories(),
          dataService.getTodos(),
          dataService.getPlannedTasks(),
          // Alone in its catch: a failure here (e.g. the table isn't there yet)
          // must not keep the rest from loading.
          dataService.getInitiatives().catch((error: unknown) => {
            console.error('Error loading initiatives:', error);
            return null;
          })
        ]);
        // Signing in or out during the load starts another one, for the other service.
        if (dataServiceRef.current !== dataService) return;

        showDay(currentDay);
        archivedDaysRef.current = archived;
        setArchivedDays(archived);
        archiveSinceRef.current = since;
        setArchiveSince(since);

        // Load projects
        let resolvedProjects: Project[];
        if (loadedProjects.length > 0) {
          // Merge: start from defaults so missing defaults always appear, but
          // prefer the saved version when name+client matches a default (so
          // user edits to hourly rate, color, etc. survive reloads).
          const defaultProjects = convertDefaultProjects(DEFAULT_PROJECTS);
          const mergedProjects = [...defaultProjects];

          loadedProjects.forEach((savedProject: Project) => {
            // Match on id first: a renamed default keeps its original derived
            // id, so a name+client comparison alone would miss it and push a
            // duplicate-id row (Postgres upsert then fails with 21000). Fall
            // back to name+client for projects that predate stable ids.
            const defaultIndex = mergedProjects.findIndex(
              defaultProject =>
                defaultProject.id === savedProject.id ||
                (defaultProject.name === savedProject.name &&
                  defaultProject.client === savedProject.client)
            );
            if (defaultIndex !== -1) {
              mergedProjects[defaultIndex] = savedProject;
            } else {
              mergedProjects.push(savedProject);
            }
          });

          resolvedProjects = mergedProjects;
        } else {
          resolvedProjects = convertDefaultProjects(DEFAULT_PROJECTS);
        }

        // Normalize the archived flag for projects saved before it existed.
        // Keeps legacy data working without a storage migration.
        // A copy would count as changed (see SavedRows), so only those are copied.
        resolvedProjects = resolvedProjects.map(project =>
          project.archived === undefined ? { ...project, archived: false } : project
        );
        projectsRef.current = resolvedProjects;
        setProjects(resolvedProjects);

        // Load clients, then reconcile against the client name strings
        // referenced by projects so every project's client is represented as a
        // managed record. Names already present (active OR archived) are left
        // untouched — only genuinely missing names are appended as active
        // clients. This runs on every load and is idempotent, covering both
        // first run and clients introduced later (e.g. via CSV import).
        const existingNames = new Set(loadedClients.map(client => client.name));
        const missingNames = Array.from(
          new Set(
            resolvedProjects
              .map(project => project.client?.trim())
              .filter((name): name is string => !!name)
          )
        ).filter(name => !existingNames.has(name));

        if (missingNames.length > 0) {
          const seededClients: Client[] = missingNames.map((name, index) => ({
            id: `seed-${index}-${Date.now()}`,
            name,
            archived: false,
            createdAt: new Date().toISOString()
          }));
          const reconciledClients = [...loadedClients, ...seededClients];
          setClients(reconciledClients);
          clientsRef.current = reconciledClients;
          // A client that can't be saved is added again on the next load. It
          // must not keep the categories, to-dos, and board from loading.
          try {
            await dataService.saveClients(reconciledClients);
          } catch (error) {
            console.error("❌ Error saving clients found on projects:", error);
          }
        } else {
          setClients(loadedClients);
          clientsRef.current = loadedClients;
        }

        // Load categories
        if (loadedCategories.length > 0) {
          setCategories(loadedCategories);
        } else {
          setCategories(DEFAULT_CATEGORIES);
        }

        setTodoItems(loadedTodos);

        // Load planned tasks — normalize legacy records missing the new fields
        const loadedPlannedTasks = rawPlannedTasks.map(withTimeFields);
        plannedTasksRef.current = loadedPlannedTasks;
        setPlannedTasks(loadedPlannedTasks);

        if (loadedInitiatives) {
          areInitiativesReadRef.current = true;
          initiativesRef.current = loadedInitiatives;
          setInitiatives(loadedInitiatives);
        }

        // Guest data is migrated into the account once per sign-in (the full
        // migration costs several reads). Later signed-in loads only recover
        // the current-day crash copy, compared against the day read above.
        if (currentAuthStateRef.current && dataService) {
          const userId = userIdRef.current;
          // A bigger day on this device is about to be uploaded. It has to be
          // shown too: the next save deletes server tasks that aren't in memory.
          const localDay = await getLocalCurrentDay();
          const uploadsLocalDay = shouldRecoverLocalCurrentDay(localDay, currentDay);
          let isUploaded: boolean;
          if (isGuestDataMigrated(userId)) {
            const recovered = await dataService.recoverLocalCurrentDay(currentDay);
            isUploaded = recovered;
            if (!recovered) {
              toast({
                title: "Data sync failed",
                description: "Your unsaved work from last session couldn't be uploaded. It's still saved on this device.",
                variant: "destructive"
              });
            }
          } else {
            const migrated = await dataService.migrateFromLocalStorage();
            isUploaded = migrated;
            if (migrated) {
              markGuestDataMigrated(userId);
            } else {
              toast({
                title: "Data sync failed",
                description: "Some local data couldn't be migrated to your account. Your data is still saved locally.",
                variant: "destructive"
              });
            }
            // Reload planned tasks so the session reflects what migration wrote.
            const rawPostMigrationTasks = await dataService.getPlannedTasks();
            const postMigrationTasks = rawPostMigrationTasks.map(withTimeFields);
            plannedTasksRef.current = postMigrationTasks;
            setPlannedTasks(postMigrationTasks);

            try {
              const postMigrationInitiatives = await dataService.getInitiatives();
              initiativesRef.current = postMigrationInitiatives;
              setInitiatives(postMigrationInitiatives);
            } catch (error) {
              console.error('Error reloading initiatives after migration:', error);
            }
          }
          if (uploadsLocalDay && isUploaded) {
            showDay(await dataService.getCurrentDay());
          } else if (uploadsLocalDay) {
            // Still only on this device: show it as unsaved, so signing out
            // tries again and asks before removing it.
            showDay(localDay);
            isDayUnsavedRef.current = true;
            setIsDayUnsaved(true);
          }
        } else {
          // Guest mode: anything written now is new to the account, so the
          // next sign-in runs the full migration again.
          clearGuestMigrationMarker();
        }

        // Allow todo/planned-task save effects to fire for user-initiated changes
        todoLoadedRef.current = true;
        plannedLoadedRef.current = true;
        initiativesLoadedRef.current = true;
        if (dataServiceRef.current === dataService) loadedServiceRef.current = dataService;

        // Only a clean guest-mode reload after "Remove" lets backups resume.
        if (isRemovalReload) resumeBackupsRef.current?.();
      } catch (error) {
        console.error('Error loading data:', error);
        if (dataServiceRef.current === dataService) setLoadFailed(true);
        if (isRemovalReload) {
          // Backups stay paused (fail closed) until the app restarts.
          toast({
            title: "Couldn't finish removing your data",
            description: "Restart the app to make sure nothing from your account is backed up again.",
            variant: "destructive"
          });
        }
      } finally {
        if (dataServiceRef.current === dataService) setLoading(false);
        if (isRemovalReload) removalReloadServiceRef.current = null;
      }
    };

    loadData();
  }, [dataService, loadAttempt]);

  // reconcileCurrentDay is defined further down; save paths above it reach it
  // through this ref.
  const reconcileCurrentDayRef = useRef<(() => Promise<ReconcileResult>) | null>(null);

  // Refs to hold the latest state without causing effect reruns
  const latestStateRef = useRef({
    isDayStarted,
    dayStartTime,
    currentTask,
    tasks
  });

  // Update the ref whenever state changes
  useEffect(() => {
    latestStateRef.current = {
      isDayStarted,
      dayStartTime,
      currentTask,
      tasks
    };
  }, [isDayStarted, dayStartTime, currentTask, tasks]);

  // For rows saved as soon as they change. One that fails is sent again by the
  // next forceSyncToDatabase(), which finds it unsaved.
  const saveInBackground = useCallback((save: Promise<void> | undefined) => {
    save?.catch(error => {
      console.error('❌ Error saving a change:', error);
      setHasUnsavedChanges(true);
    });
  }, []);

  // Opening the app loads only the latest days. The rest are read here, when a
  // page or a file asks for them, or before a change that has to reach every day.
  const loadFullArchive = useCallback(async (): Promise<DayRecord[] | null> => {
    const service = dataServiceRef.current;
    if (!service || loadedServiceRef.current !== service) return null;
    if (!archiveSinceRef.current) return archivedDaysRef.current;
    if (fullArchiveReadRef.current?.service === service) return fullArchiveReadRef.current.read;

    const read = (async () => {
      try {
        const everyDay = await service.getArchivedDays();
        const since = archiveSinceRef.current;
        if (loadedServiceRef.current !== service) return null;
        if (!since) return archivedDaysRef.current;
        // Days already here stay as they are: they may hold newer edits.
        const addOlder = (days: DayRecord[]) => {
          const ids = new Set(days.map(day => day.id));
          return [...days, ...everyDay.filter(day => day.startTime < since && !ids.has(day.id))];
        };
        archivedDaysRef.current = addOlder(archivedDaysRef.current);
        setArchivedDays(addOlder);
        archiveSinceRef.current = null;
        setArchiveSince(null);
        return archivedDaysRef.current;
      } catch (error) {
        console.error('❌ Error loading older days:', error);
        return null;
      } finally {
        if (fullArchiveReadRef.current?.service === service) fullArchiveReadRef.current = null;
      }
    })();
    fullArchiveReadRef.current = { service, read };
    return read;
  }, []);

  // For reads that bring back the whole archive at once.
  const showFullArchive = useCallback((days: DayRecord[]) => {
    archivedDaysRef.current = days;
    setArchivedDays(days);
    archiveSinceRef.current = null;
    setArchiveSince(null);
  }, []);

  // Every save of the open day goes through here. Resolves to false when it
  // didn't reach storage, and never rejects. Signed in, a day that couldn't be
  // saved is also written to this device, so closing the app doesn't lose it.
  // `quiet` is for callers that report the failure themselves.
  const saveDay = useCallback(async (day: CurrentDayData, { quiet = false } = {}): Promise<boolean> => {
    const service = dataServiceRef.current;
    if (!service || loadedServiceRef.current !== service) return false;
    lastDayRef.current = day;
    pendingDaySavesRef.current += 1;
    setIsDayUnsaved(true);
    const updateLocalCopy = () => {
      if (currentAuthStateRef.current && dataServiceRef.current === service) {
        writeLocalCurrentDayCopy(lastDayRef.current);
      }
    };

    try {
      await service.saveCurrentDay(day);
      setLastSyncTime(new Date());
      if (lastDayRef.current === day) setIsDayUnsaved(false);
      if (isDayUnsavedRef.current) {
        isDayUnsavedRef.current = false;
        updateLocalCopy();
      }
      return true;
    } catch (error) {
      if (isCurrentDayArchivedError(error)) {
        return (await reconcileCurrentDayRef.current?.()) === 'adopted-remote';
      }
      console.error('❌ Error saving current day:', error);
      setIsDayUnsaved(true);
      updateLocalCopy();
      if (!quiet && !isDayUnsavedRef.current) {
        toast({
          title: "Your day isn't saved yet",
          description: "It couldn't be saved to your account. Keep the app open. Saving is tried again when you make a change or reconnect.",
          variant: "destructive",
          duration: 7000
        });
      }
      isDayUnsavedRef.current = true;
      return false;
    } finally {
      pendingDaySavesRef.current -= 1;
    }
  }, []);

  // Electron-only disk backup, a separate failure domain from localStorage.
  // No-ops on web/PWA builds. Fires at the same critical-save points as the
  // existing manual-sync architecture — this is not a new autosave trigger.
  const { writeBackup, writeBackupDebounced, registerQuitFlush, clearDiskBackups, resumeBackups } = useElectronBackup();
  clearDiskBackupsRef.current = clearDiskBackups;
  resumeBackupsRef.current = resumeBackups;

  // Runs right before a user-initiated sign-out, while the session is still
  // valid. "Keep a copy" copies cloud data to this device (after
  // supabase.auth.signOut() resolves, SupabaseService reads fail with "User not
  // authenticated", so this can't wait for the auth change). "Remove from this
  // device" also deletes the desktop disk backups, which hold full snapshots.
  useEffect(() => {
    if (!setBeforeSignOut) return;
    setBeforeSignOut(async ({ keepLocalCopy }) => {
      if (!keepLocalCopy) {
        const result = await clearDiskBackups();
        if (!result.ok) console.error('❌ Could not delete desktop backups:', result.error);
        return;
      }
      const service = dataServiceRef.current;
      if (!currentAuthStateRef.current || !service) return;
      await service.migrateToLocalStorage();
      // A copy that finishes after the sign-out timeout must not mark the
      // next sign-out as already copied.
      if (currentAuthStateRef.current) migratedBeforeSignOutRef.current = true;
    });
    return () => setBeforeSignOut(null);
  }, [setBeforeSignOut, clearDiskBackups]);

  // If Supabase fails to sign out after a "Remove" clear, the user is still
  // signed in and no guest-mode reload will come to resume backups, so resume
  // them here. The disk backups themselves stay deleted until the next write.
  useEffect(() => {
    if (!setOnSignOutFailed) return;
    setOnSignOutFailed(() => {
      migratedBeforeSignOutRef.current = false;
      resumeBackups();
    });
    return () => setOnSignOutFailed(null);
  }, [setOnSignOutFailed, resumeBackups]);


  const buildFullSnapshot = useCallback(() => ({
    currentDay: { ...latestStateRef.current, _v: SCHEMA_VERSION },
    projects: projectsRef.current,
    categories: categoriesRef.current,
    archivedDays: archivedDaysRef.current,
    todoItems,
    plannedTasks: plannedTasksRef.current,
    clients: clientsRef.current,
    initiatives: initiativesRef.current
  }), [todoItems]);

  const handleQuitFlush = useCallback(async () => {
    if (loadedServiceRef.current !== dataServiceRef.current) return;
    // Mirrors the existing beforeunload synchronous write, plus a final disk backup.
    try {
      localStorage.setItem(
        STORAGE_KEYS.CURRENT_DAY,
        JSON.stringify({ ...latestStateRef.current, _v: SCHEMA_VERSION })
      );
    } catch {
      // localStorage unavailable (quota exceeded, private mode); best effort only.
    }
    // Awaited so the quit-flush ack (and the resulting window close) doesn't fire
    // until the disk write actually settles — within QUIT_FLUSH_TIMEOUT_MS, the
    // main process still closes the window even if this hangs or errors.
    await writeBackup(buildFullSnapshot());
  }, [writeBackup, buildFullSnapshot]);

  useEffect(() => {
    registerQuitFlush(handleQuitFlush);
  }, [registerQuitFlush, handleQuitFlush]);

  // Manual sync function - saves ALL data types
  const forceSyncToDatabase = useCallback(async () => {
    if (!dataService || loadedServiceRef.current !== dataService) {
      return false;
    }

    setIsSyncing(true);

    try {
      // Save all data types in parallel; use allSettled so a single failure
      // doesn't silently leave other saves in an unknown state.
      // Timed tasks are saved with their project's id, looked up by name, so
      // they wait for the projects: a new name is only known after that save.
      const projectsSaved = dataService.saveProjects(projectsRef.current);
      const afterProjects = (save: () => Promise<void>) => projectsSaved.then(save, save);
      const results = await Promise.allSettled([
        projectsSaved,
        afterProjects(async () => {
          if (!(await saveDay(latestStateRef.current, { quiet: true }))) {
            throw new Error("The open day wasn't saved");
          }
        }),
        afterProjects(() => dataService.saveArchivedDays(archivedDaysRef.current)),
        dataService.saveCategories(categoriesRef.current),
        dataService.saveTodos(todoItems),
        dataService.savePlannedTasks(plannedTasksRef.current),
        // After a failed read the list isn't complete, and some backends replace it whole.
        areInitiativesReadRef.current ? dataService.saveInitiatives(initiativesRef.current) : undefined
      ]);

      const failed = results.filter((r) => r.status === "rejected");
      if (failed.length > 0) {
        console.error(
          "❌ Manual sync partially failed:",
          failed.map((f) => (f as PromiseRejectedResult).reason)
        );
        // Do not mark sync as successful when any save failed
        return false;
      }

      setLastSyncTime(new Date());
      setHasUnsavedChanges(false);
      writeBackupDebounced(buildFullSnapshot());
      return true;
    } catch (error) {
      console.error('❌ Manual sync failed:', error);
      return false;
    } finally {
      setIsSyncing(false);
    }
  }, [dataService, saveDay, todoItems, writeBackupDebounced, buildFullSnapshot]);

  // Load current day data (for periodic sync)
  const loadCurrentDay = useCallback(async () => {
    if (!dataService || loading) return;

    try {
      setIsSyncing(true);
      const currentDay = await dataService.getCurrentDay();
      if (currentDay) {
        setIsDayStarted(currentDay.isDayStarted);
        setDayStartTime(currentDay.dayStartTime);
        setTasks(currentDay.tasks);
        setCurrentTask(currentDay.currentTask);
        setLastSyncTime(new Date());
      }
    } catch (error) {
      console.error('❌ Error loading current day updates:', error);
    } finally {
      setIsSyncing(false);
    }
  }, [dataService, loading]);

  const applyCurrentDay = useCallback((day: CurrentDayData) => {
    setIsDayStarted(day.isDayStarted);
    setDayStartTime(day.dayStartTime);
    setTasks(day.tasks);
    setCurrentTask(day.currentTask);
    latestStateRef.current = {
      isDayStarted: day.isDayStarted,
      dayStartTime: day.dayStartTime,
      currentTask: day.currentTask,
      tasks: day.tasks
    };
    writeLocalCurrentDayCopy(day);
  }, []);

  // Checks this device's open day against the server (signed-in mode only).
  // Another device may have archived, discarded, or replaced the day since this
  // device last loaded it, for example an iPhone PWA resumed from the
  // background. When the server has moved on, this device adopts the server's
  // day, but only if that loses nothing: the local day has no tasks, or its
  // tasks are already in the archive. Otherwise (e.g. work logged offline that
  // never reached the server) the local day is kept.
  //
  // Cost: one current-day read (2 Supabase calls) when the days match, plus one
  // archive read only when they differ and the local day has tasks.
  const reconcileCurrentDay = useCallback(async (): Promise<ReconcileResult> => {
    const service = dataServiceRef.current;
    if (!service || !currentAuthStateRef.current) return 'unchanged';

    const local = latestStateRef.current;
    let remote: CurrentDayData | null;
    try {
      remote = await service.getCurrentDay();
    } catch (error) {
      console.warn('⚠️ Could not check the current day against the server:', error);
      return 'failed';
    }

    const dayKey = (day: { isDayStarted: boolean; dayStartTime: Date | null } | null) =>
      day?.isDayStarted && day.dayStartTime ? day.dayStartTime.getTime() : null;
    if (dayKey(remote) === dayKey(local)) {
      // The same day, maybe with changes from another device. Nothing here is
      // waiting to be saved, so show the account's version.
      const isSettled = !isDayUnsavedRef.current && pendingDaySavesRef.current === 0;
      if (remote?.isDayStarted && isSettled && latestStateRef.current === local && !isSameDay(remote, local)) {
        applyCurrentDay(remote);
      }
      return 'unchanged';
    }

    let refreshedArchive: DayRecord[] | null = null;
    if (local.tasks.length > 0) {
      try {
        refreshedArchive = await service.getArchivedDays();
      } catch (error) {
        console.warn('⚠️ Could not read the archive while checking the current day:', error);
        return 'failed';
      }
      const archivedTaskIds = new Set(
        refreshedArchive.flatMap(day => day.tasks.map(task => task.id))
      );
      if (!local.tasks.some(task => archivedTaskIds.has(task.id))) {
        return 'kept-local';
      }
    }

    // The server may have been read before the local day changed again.
    if (latestStateRef.current !== local) return 'unchanged';

    applyCurrentDay(remote ?? EMPTY_CURRENT_DAY);
    if (refreshedArchive) showFullArchive(refreshedArchive);
    isDayUnsavedRef.current = false;
    setIsDayUnsaved(false);
    setLastSyncTime(new Date());
    if (local.tasks.length > 0) {
      toast({
        title: 'Already archived on another device',
        description: 'This device has been updated with your latest data. Nothing was lost.',
        duration: 6000
      });
    }
    return 'adopted-remote';
  }, [applyCurrentDay, showFullArchive]);
  reconcileCurrentDayRef.current = reconcileCurrentDay;

  // Returning to the app (e.g. reopening the iPhone PWA) while a day is open:
  // re-check it against the server, since another device may have archived it.
  useEffect(() => {
    if (!isAuthenticated) return;
    let lastCheck = 0;
    const handleVisible = () => {
      if (document.visibilityState !== 'visible') return;
      if (!latestStateRef.current.isDayStarted) return;
      const nowMs = Date.now();
      if (nowMs - lastCheck < RESUME_RECONCILE_INTERVAL_MS) return;
      lastCheck = nowMs;
      // Work still waiting to be saved goes first; reading would show the account's older copy.
      if (isDayUnsavedRef.current) void saveDay(latestStateRef.current, { quiet: true });
      else void reconcileCurrentDay();
    };
    document.addEventListener('visibilitychange', handleVisible);
    return () => document.removeEventListener('visibilitychange', handleVisible);
  }, [isAuthenticated, reconcileCurrentDay, saveDay]);

  // Save on window close to prevent data loss.
  // Uses latestStateRef to avoid stale-closure races (e.g. hard-refresh immediately
  // after archiving, before React re-renders and re-registers this handler).
  useEffect(() => {
    const handleBeforeUnload = (_event: BeforeUnloadEvent) => {
      if (!dataService || loadedServiceRef.current !== dataService) return;
      const state = latestStateRef.current;
      if (!state.isDayStarted && state.tasks.length === 0) return;
      // Async saves cannot be reliably awaited during beforeunload, so write the
      // current state synchronously to localStorage as a guaranteed crash backup.
      // Supabase-mode users will have this local copy available for recovery on next load.
      try {
        localStorage.setItem(
          STORAGE_KEYS.CURRENT_DAY,
          JSON.stringify({ ...state, _v: SCHEMA_VERSION })
        );
      } catch {
        // localStorage unavailable (quota exceeded, private mode); best effort only.
      }
    };

    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [dataService]);


  // Sync to backend when coming back online
  useEffect(() => {
    const handleOnline = () => {
      if (loadFailed) {
        retryLoad();
        return;
      }
      if (!isAuthenticated) return;
      forceSyncToDatabase();
    };

    window.addEventListener('online', handleOnline);
    return () => window.removeEventListener('online', handleOnline);
  }, [isAuthenticated, loadFailed, retryLoad, forceSyncToDatabase]);

  const looksStale =
    isDayStarted &&
    !!dayStartTime &&
    dayStartTime.toDateString() !== new Date().toDateString();
  const staleDayKey = looksStale && dayStartTime ? dayStartTime.getTime() : null;

  // The "Unfinished Work Day" prompt only opens once the open day has been
  // checked against the server, so a day already archived on another device is
  // never offered for Discard. Guest mode has no server and passes at once.
  const [verifiedStaleDayKey, setVerifiedStaleDayKey] = useState<number | null>(null);
  useEffect(() => {
    if (staleDayKey === null || loading || !dataService) return;
    if (verifiedStaleDayKey === staleDayKey) return;
    let cancelled = false;
    reconcileCurrentDay().then(result => {
      if (cancelled || result === 'adopted-remote') return;
      setVerifiedStaleDayKey(staleDayKey);
    });
    return () => {
      cancelled = true;
    };
  }, [staleDayKey, verifiedStaleDayKey, loading, dataService, reconcileCurrentDay]);

  const isDayStale = staleDayKey !== null && verifiedStaleDayKey === staleDayKey;

  /**
   * Called whenever a timed Task ends (endDay, startNewTask ending the previous task).
   * Finds the planned task whose timeEntries includes the given taskId, updates that
   * entry's duration, and recalculates timeSpent. Ref-based, so it needs no deps.
   */
  const accumulatePlannedTaskTime = useCallback((endedTaskId: string, duration: number) => {
    const now = new Date().toISOString();
    let changed = false;
    const next = plannedTasksRef.current.map(pt => {
      const entryIdx = pt.timeEntries.findIndex(e => e.taskId === endedTaskId);
      if (entryIdx === -1) return pt;
      const oldDuration = pt.timeEntries[entryIdx].duration;
      const updatedEntries = pt.timeEntries.map((e, i) =>
        i === entryIdx ? { ...e, duration } : e
      );
      const updated: PlannedTask = {
        ...pt,
        timeEntries: updatedEntries,
        timeSpent: pt.timeSpent - oldDuration + duration,
        updatedAt: now
      };
      changed = true;
      if (plannedLoadedRef.current) saveInBackground(dataServiceRef.current?.upsertPlannedTask(updated));
      return updated;
    });
    if (changed) {
      plannedTasksRef.current = next;
      setPlannedTasks(next);
    }
  }, [saveInBackground]);

  const startDay = useCallback((startDateTime?: Date) => {
    const now = startDateTime || new Date();
    const roundedTime = roundToNearest15Minutes(now);

    setIsDayStarted(true);
    setDayStartTime(roundedTime);

    void saveDay({ isDayStarted: true, dayStartTime: roundedTime, currentTask: null, tasks });
  }, [saveDay, tasks]);

  const endDay = useCallback((endDateTime?: Date) => {
    // Round the same way startDay rounds dayStartTime — otherwise the
    // archived day's end time (and the last task's endTime, which mirrors
    // it here) stays at the exact clock-out timestamp while every place
    // that displays it (ArchiveEditDialog, TaskEditDialog, etc.) rounds to
    // the nearest 15 minutes, producing a mismatch between what's shown
    // and what was actually persisted.
    //
    // Rounding can land before the running task's (unrounded) start or the
    // day start, which would yield a negative duration — never end earlier
    // than the latest moment already recorded.
    const roundedEndTime = roundToNearest15Minutes(endDateTime ?? new Date());
    const earliestEndMs = Math.max(
      dayStartTime?.getTime() ?? 0,
      currentTask?.startTime.getTime() ?? 0,
      ...tasks.map(t => t.endTime?.getTime() ?? 0)
    );
    const effectiveEndTime =
      roundedEndTime.getTime() < earliestEndMs ? new Date(earliestEndMs) : roundedEndTime;
    let finalTasks = tasks;
    if (currentTask) {
      const duration = elapsedMs(currentTask.startTime, effectiveEndTime);
      const endedTask = {
        ...currentTask,
        endTime: effectiveEndTime,
        duration
      };
      finalTasks = tasks.map(t => (t.id === currentTask.id ? endedTask : t));
      setTasks(finalTasks);
      setCurrentTask(null);
      accumulatePlannedTaskTime(currentTask.id, duration);
    }
    setIsDayStarted(false);
    // Save with freshly computed state to avoid reading from stale latestStateRef
    void saveDay({ isDayStarted: false, dayStartTime, currentTask: null, tasks: finalTasks });
  }, [tasks, currentTask, dayStartTime, saveDay, accumulatePlannedTaskTime]);

  // Discard only ever clears the open day on this device and, when the server
  // holds that same day, its current (un-archived) tasks. Archived tasks are
  // never touched. Signed in, the day is re-checked against the server first:
  // if another device already archived or replaced it, this device adopts the
  // server's state and nothing is deleted.
  const discardDay = useCallback(async () => {
    let writeRemote = true;
    if (currentAuthStateRef.current) {
      const result = await reconcileCurrentDay();
      if (result === 'adopted-remote') return;
      // The local day never reached the server (or the server holds a
      // different day), so there is nothing remote to clear.
      if (result === 'kept-local') writeRemote = false;
    }
    setIsDayStarted(false);
    setDayStartTime(null);
    setCurrentTask(null);
    setTasks([]);
    latestStateRef.current = { ...EMPTY_CURRENT_DAY };
    writeLocalCurrentDayCopy(EMPTY_CURRENT_DAY);
    if (writeRemote) await saveDay({ ...EMPTY_CURRENT_DAY });
    else setIsDayUnsaved(false);
  }, [reconcileCurrentDay, saveDay]);

  // `day` is passed explicitly (rather than read from state) so a caller can
  // start a day and its first task in the same tick without a stale closure
  // persisting `isDayStarted: false`.
  const beginTask = useCallback((
    day: { isDayStarted: boolean; dayStartTime: Date | null },
    title: string,
    description?: string,
    project?: string,
    client?: string,
    category?: string
  ): string => {
    const now = new Date();

    // End current task if exists and compute the updated task list synchronously
    let baseTasks = tasks;
    if (currentTask) {
      const duration = elapsedMs(currentTask.startTime, now);
      const endedTask = {
        ...currentTask,
        endTime: now,
        duration
      };
      baseTasks = tasks.map(t => (t.id === currentTask.id ? endedTask : t));
      setTasks(baseTasks);
      accumulatePlannedTaskTime(currentTask.id, duration);
    }

    // Determine start time: use dayStartTime for first task, otherwise use current time
    const taskStartTime =
      tasks.length === 0 && day.dayStartTime ? day.dayStartTime : now;

    // Create new task
    const newTask: Task = {
      id: crypto.randomUUID(),
      title,
      description,
      startTime: taskStartTime,
      project,
      client,
      category
    };

    const updatedTasks = [...baseTasks, newTask];
    setTasks(updatedTasks);
    setCurrentTask(newTask);
    // Save with freshly computed state to avoid reading from stale latestStateRef
    void saveDay({ isDayStarted: day.isDayStarted, dayStartTime: day.dayStartTime, currentTask: newTask, tasks: updatedTasks });
    return newTask.id;
  }, [tasks, currentTask, saveDay, accumulatePlannedTaskTime]);

  const startNewTask = useCallback((
    title: string,
    description?: string,
    project?: string,
    client?: string,
    category?: string
  ): string =>
    beginTask({ isDayStarted, dayStartTime }, title, description, project, client, category),
  [beginTask, isDayStarted, dayStartTime]);

  const updateTask = useCallback((taskId: string, updates: Partial<Task>) => {
    const updatedTasks = tasks.map(task => (task.id === taskId ? { ...task, ...updates } : task));
    const updatedCurrentTask = currentTask?.id === taskId ? { ...currentTask, ...updates } : currentTask;
    setTasks(updatedTasks);
    if (currentTask?.id === taskId) {
      setCurrentTask(updatedCurrentTask ?? null);
    }
    void saveDay({ isDayStarted, dayStartTime, currentTask: updatedCurrentTask ?? null, tasks: updatedTasks });
  }, [tasks, currentTask, dayStartTime, isDayStarted, saveDay]);

  const deleteTask = useCallback((taskId: string) => {
    const updatedTasks = tasks.filter(task => task.id !== taskId);
    const updatedCurrentTask = currentTask?.id === taskId ? null : currentTask;
    setTasks(updatedTasks);
    if (currentTask?.id === taskId) {
      setCurrentTask(null);
    }
    void saveDay({ isDayStarted, dayStartTime, currentTask: updatedCurrentTask, tasks: updatedTasks });
  }, [tasks, currentTask, dayStartTime, isDayStarted, saveDay]);

  // Reopens a previously completed task as the current task (clears endTime/duration).
  // Used when the active task is deleted and the user chooses to resume the one before it.
  const reopenTask = useCallback((taskId: string) => {
    const target = tasks.find(t => t.id === taskId);
    if (!target) return;
    const { endTime, duration, ...reopened } = target;
    const updatedTasks = tasks.map(t => (t.id === taskId ? reopened : t));
    setTasks(updatedTasks);
    setCurrentTask(reopened);
    void saveDay({ isDayStarted, dayStartTime, currentTask: reopened, tasks: updatedTasks });
  }, [tasks, dayStartTime, isDayStarted, saveDay]);

  const postDay = useCallback(async (notes?: string) => {
    if (!dayStartTime) return;

    // Collect incomplete checklist items from task descriptions so they carry
    // over to the next day as standalone to-do items.
    const nowMs = Date.now();
    const carriedOverItems: TodoItem[] = tasks.flatMap((task, taskIdx) =>
      parseTaskChecklist(task.description ?? "")
        .filter(entry => !entry.completed)
        .map((entry, entryIdx) => ({
          id: `todo-${nowMs}-${taskIdx}-${entryIdx}-${Math.random().toString(36).slice(2, 7)}`,
          text: entry.text,
          completed: false,
          createdAt: new Date().toISOString()
        }))
    );
    const carriedOverIds = new Set(carriedOverItems.map(item => item.id));

    // The end time isn't stored with an ended day, so after a reload it comes from
    // the last task. "Now" would be whenever the day happens to be posted.
    const lastEnd = Math.max(...tasks.map(task => task.endTime?.getTime() ?? 0), 0);

    const dayRecord: DayRecord = {
      id: crypto.randomUUID(),
      date: dayStartTime.toDateString(),
      tasks: tasks,
      totalDuration: calcTotalDayDuration(tasks, currentTask, new Date()),
      startTime: dayStartTime,
      endTime: lastEnd > 0 ? new Date(lastEnd) : new Date(),
      notes
    };

    // Validate we have tasks to archive
    if (tasks.length === 0) {
      console.warn('⚠️ Archiving day with no tasks');
    }

    // Update state optimistically
    setArchivedDays(prev => [...prev, dayRecord]);

    // Carry over incomplete checklist items as to-dos (always update state for consistency)
    const updatedTodos = [...todoItems, ...carriedOverItems];
    setTodoItems(updatedTodos);

    // Clear current day data
    setDayStartTime(null);
    setCurrentTask(null);
    setTasks([]);
    setIsDayStarted(false);

    // Immediately sync the ref so beforeunload/handleBackground can't race and
    // overwrite localStorage with the old (pre-archive) state before React re-renders.
    latestStateRef.current = { isDayStarted: false, dayStartTime: null, currentTask: null, tasks: [] };

    // Save immediately since this is a critical action
    if (dataService) {
      try {
        // Save the archived days with enhanced error handling
        await dataService.saveArchivedDays([...archivedDays, dayRecord]);

        // Save the cleared current day state so refresh shows "Start Day" screen
        await dataService.saveCurrentDay({
          isDayStarted: false,
          dayStartTime: null,
          currentTask: null,
          tasks: []
        });

        // Persist carried-over to-do items
        if (carriedOverItems.length > 0) {
          await dataService.saveTodos(updatedTodos);
        }

        // Drop the signed-in crash copy of the day just archived, so a later
        // load can't upload it again as an "unfinished day".
        writeLocalCurrentDayCopy(EMPTY_CURRENT_DAY);
        lastDayRef.current = EMPTY_CURRENT_DAY;
        isDayUnsavedRef.current = false;
        setIsDayUnsaved(false);

        // Snapshot built from the values just persisted above, not the
        // (stale, pre-archive) archivedDays/todoItems closures.
        writeBackupDebounced({
          currentDay: { isDayStarted: false, dayStartTime: null, currentTask: null, tasks: [], _v: SCHEMA_VERSION },
          projects: projectsRef.current,
          categories,
          archivedDays: [...archivedDays, dayRecord],
          todoItems: updatedTodos,
          plannedTasks: plannedTasksRef.current,
          clients: clientsRef.current,
          initiatives: initiativesRef.current
        });

        // Show success notification to user
        toast({
          title: 'Day Archived Successfully',
          description: `${dayRecord.tasks.length} task(s) archived for ${dayRecord.date}`,
          duration: 5000
        });
      } catch (error) {
        console.error('❌ CRITICAL ERROR saving archived day:', error);
        console.error('📋 Failed to archive day data:', {
          dayId: dayRecord.id,
          date: dayRecord.date,
          tasksCount: dayRecord.tasks.length,
          taskTitles: dayRecord.tasks.map(t => t.title)
        });

        // Rollback optimistic update since save failed
        setArchivedDays(prev => prev.filter(day => day.id !== dayRecord.id));

        // Rollback carried-over to-do items using IDs to avoid stale-closure issues
        if (carriedOverItems.length > 0) {
          setTodoItems(prev => prev.filter(item => !carriedOverIds.has(item.id)));
        }

        // Restore the current day state since archiving failed
        setDayStartTime(dayRecord.startTime);
        setTasks(dayRecord.tasks);
        setIsDayStarted(true);

        // Restore current task if there was one
        const lastTask = dayRecord.tasks[dayRecord.tasks.length - 1];
        if (lastTask && !lastTask.endTime) {
          setCurrentTask(lastTask);
        }

        // Show error notification to user
        toast({
          title: 'Archive Failed',
          description: `Failed to archive day data: ${error instanceof Error ? error.message : 'Unknown error'}. Your current day has been restored. Please try archiving again.`,
          variant: 'destructive',
          duration: 7000
        });
      }
    }
  }, [dayStartTime, tasks, currentTask, archivedDays, todoItems, categories, dataService, writeBackupDebounced]);

  // Project management functions - NO AUTOMATIC SAVING
  // projectsRef is updated synchronously so forceSyncToDatabase() always reads
  // the latest list even when called immediately after a mutation.
  const addProject = useCallback((project: Omit<Project, 'id'>) => {
    const newProject: Project = {
      ...project,
      id: crypto.randomUUID()
    };
    const next = [...projectsRef.current, newProject];
    projectsRef.current = next;
    setProjects(next);
    setHasUnsavedChanges(true);
    return newProject;
  }, []);

  // Tasks store the names of their project and client, so past, open, and board
  // tasks have to follow a rename. Changes state only: the caller saves with
  // forceSyncToDatabase, which already sends all of these. Leaves board tasks'
  // updatedAt alone, or old Done tasks would come back into view.
  const renameInTasks = useCallback((
    matches: (task: { project?: string; client?: string }) => boolean,
    names: { project?: string; client?: string }
  ) => {
    const rename = <T extends { project?: string; client?: string }>(items: T[]): T[] =>
      items.some(matches) ? items.map(item => (matches(item) ? { ...item, ...names } : item)) : items;

    const days = archivedDaysRef.current;
    const nextDays = days.map(day => {
      const dayTasks = rename(day.tasks);
      return dayTasks === day.tasks ? day : { ...day, tasks: dayTasks };
    });
    const daysChanged = nextDays.some((day, i) => day !== days[i]);
    if (daysChanged) {
      archivedDaysRef.current = nextDays;
      setArchivedDays(nextDays);
    }

    const current = latestStateRef.current;
    const nextTasks = rename(current.tasks);
    const nextCurrentTask = current.currentTask && rename([current.currentTask])[0];
    const dayChanged = nextTasks !== current.tasks || nextCurrentTask !== current.currentTask;
    if (dayChanged) {
      latestStateRef.current = { ...current, tasks: nextTasks, currentTask: nextCurrentTask };
      setTasks(nextTasks);
      setCurrentTask(nextCurrentTask);
    }

    const nextPlanned = rename(plannedTasksRef.current);
    const plannedChanged = nextPlanned !== plannedTasksRef.current;
    if (plannedChanged) {
      plannedTasksRef.current = nextPlanned;
      setPlannedTasks(nextPlanned);
    }
    return daysChanged || dayChanged || plannedChanged;
  }, []);

  const updateProject = useCallback((projectId: string, updates: Partial<Project>) => {
    const before = projectsRef.current.find(project => project.id === projectId);
    const next = projectsRef.current.map(project =>
      project.id === projectId ? { ...project, ...updates } : project
    );
    projectsRef.current = next;
    setProjects(next);
    setHasUnsavedChanges(true);

    if (!before || !updates.name || updates.name === before.name) return;
    // Two projects can share a name. Then only the client tells their tasks apart.
    const isShared = next.some(project => project.id !== projectId && project.name === before.name);
    renameInTasks(
      task => task.project === before.name && (!isShared || task.client === before.client),
      { project: updates.name }
    );
    renameReportProject(before.name, updates.name);
  }, [renameInTasks]);

  // For the projects and tasks of a client that got a new name. Returns whether
  // there was anything to change, and so to save.
  const renameClientEverywhere = useCallback((from: string, to: string): boolean => {
    const hasProjects = projectsRef.current.some(project => project.client === from);
    if (hasProjects) {
      const next = projectsRef.current.map(project =>
        project.client === from ? { ...project, client: to } : project
      );
      projectsRef.current = next;
      setProjects(next);
    }
    const hasTasks = renameInTasks(task => task.client === from, { client: to });
    if (hasProjects || hasTasks) setHasUnsavedChanges(true);
    return hasProjects || hasTasks;
  }, [renameInTasks]);

  // Deletes immediately and explicitly rather than relying on the next
  // forceSyncToDatabase()'s saveProjects() to infer the removal from a
  // full-list diff — that diff is gone (see supabaseService.saveProjects),
  // so deletion must be a single-row operation triggered by this action.
  // Removes initiatives belonging to any of the given (now-deleted) project
  // ids. Guest-mode localStorage has no DB-level cascade to rely on, so every
  // project-removal path (single delete, reset-to-defaults) must call this.
  // Unlinks every planned task pointing at one of these initiatives and saves
  // the changed tasks in one batch. Returns the ids of the tasks it unlinked so
  // an Undo can link them again. Dangling ids are also read as unlinked
  // (progressUtils), so this is cleanup, not a correctness requirement.
  const clearedInitiativeLinksRef = useRef<Map<string, string[]>>(new Map());
  const clearInitiativeLinks = useCallback((initiativeIds: string[]): string[] => {
    if (initiativeIds.length === 0) return [];
    const idSet = new Set(initiativeIds);
    const now = new Date().toISOString();
    const changed: PlannedTask[] = [];
    const next = plannedTasksRef.current.map(t => {
      if (!t.initiativeId || !idSet.has(t.initiativeId)) return t;
      const unlinked: PlannedTask = { ...t, initiativeId: undefined, updatedAt: now };
      changed.push(unlinked);
      return unlinked;
    });
    if (changed.length === 0) return [];
    plannedTasksRef.current = next;
    setPlannedTasks(next);
    if (plannedLoadedRef.current) saveInBackground(dataServiceRef.current?.upsertPlannedTasks(changed));
    return changed.map(t => t.id);
  }, [saveInBackground]);

  const cascadeDeleteInitiativesForProjects = useCallback((projectIds: string[]) => {
    if (projectIds.length === 0) return;
    const idSet = new Set(projectIds);
    const orphanedInitiatives = initiativesRef.current.filter(i => idSet.has(i.projectId));
    if (orphanedInitiatives.length === 0) return;
    const remainingInitiatives = initiativesRef.current.filter(i => !idSet.has(i.projectId));
    initiativesRef.current = remainingInitiatives;
    setInitiatives(remainingInitiatives);
    orphanedInitiatives.forEach(i => void dataServiceRef.current?.deleteInitiative(i.id));
    clearInitiativeLinks(orphanedInitiatives.map(i => i.id));
  }, [clearInitiativeLinks]);

  const deleteProject = useCallback((projectId: string) => {
    const next = projectsRef.current.filter(project => project.id !== projectId);
    projectsRef.current = next;
    setProjects(next);
    setHasUnsavedChanges(true);
    void dataServiceRef.current?.deleteProject(projectId);
    cascadeDeleteInitiativesForProjects([projectId]);
  }, [cascadeDeleteInitiativesForProjects]);

  // Re-inserts a project removed by deleteProject (Undo). Persists
  // immediately via upsert so the row reappears even if it was already
  // deleted server-side by the explicit deleteProject call above.
  const restoreDeletedProject = useCallback((project: Project) => {
    const next = [...projectsRef.current, project];
    projectsRef.current = next;
    setProjects(next);
    setHasUnsavedChanges(true);
    saveInBackground(dataServiceRef.current?.saveProjects(next));
  }, [saveInBackground]);

  // Explicitly deletes every non-default project before installing the
  // defaults — saveProjects is upsert-only, so without this the old custom
  // projects would never be removed server-side.
  const resetProjectsToDefaults = useCallback(() => {
    const defaultProjects = convertDefaultProjects(DEFAULT_PROJECTS);
    const idsToDelete = projectsRef.current
      .filter(project => !defaultProjects.some(d => d.id === project.id))
      .map(project => project.id);
    projectsRef.current = defaultProjects;
    setProjects(defaultProjects);
    setHasUnsavedChanges(true);
    idsToDelete.forEach(id => void dataServiceRef.current?.deleteProject(id));
    saveInBackground(dataServiceRef.current?.saveProjects(defaultProjects));
    cascadeDeleteInitiativesForProjects(idsToDelete);
  }, [cascadeDeleteInitiativesForProjects, saveInBackground]);

  const archiveProject = useCallback((projectId: string) => {
    const next = projectsRef.current.map(project =>
      project.id === projectId ? { ...project, archived: true } : project
    );
    projectsRef.current = next;
    setProjects(next);
    setHasUnsavedChanges(true);
  }, []);

  const restoreProject = useCallback((projectId: string) => {
    const next = projectsRef.current.map(project =>
      project.id === projectId ? { ...project, archived: false } : project
    );
    projectsRef.current = next;
    setProjects(next);
    setHasUnsavedChanges(true);
  }, []);

  // Client management functions - NO AUTOMATIC SAVING
  // Persists the current client list to the data service. Reads from
  // clientsRef (kept in sync by every mutation) rather than the `clients`
  // closure, so a save fired immediately after a mutation sees the change.
  // Clients are no longer part of forceSyncToDatabase's bulk save — they are
  // saved here only when a client actually changes, minimizing Supabase calls.
  const persistClients = useCallback(async () => {
    if (!dataServiceRef.current) return false;
    try {
      await dataServiceRef.current.saveClients(clientsRef.current);
      return true;
    } catch (error) {
      console.error("❌ Error saving clients:", error);
      return false;
    }
  }, []);

  // Persists a single client via a one-row upsert (1 Supabase call) instead
  // of the full-list reconcile persistClients() does (2 calls). Used by the
  // add path, where nothing is ever removed.
  const persistClient = useCallback(async (client: Client) => {
    if (!dataServiceRef.current) return false;
    try {
      await dataServiceRef.current.upsertClient(client);
      return true;
    } catch (error) {
      console.error("❌ Error saving client:", error);
      return false;
    }
  }, []);

  // Returns the created client (or null if the name was blank) so the caller
  // can persist just that row via persistClient.
  const addClient = useCallback((data: { name: string; addressStreet?: string; addressCity?: string; addressState?: string; addressZip?: string; addressCountry?: string; contactName?: string; contactEmail?: string; contactWebsite?: string }): Client | null => {
    const trimmed = data.name.trim();
    if (!trimmed) return null;
    const newClient: Client = {
      id: crypto.randomUUID(),
      name: trimmed,
      archived: false,
      createdAt: new Date().toISOString(),
      addressStreet: data.addressStreet,
      addressCity: data.addressCity,
      addressState: data.addressState,
      addressZip: data.addressZip,
      addressCountry: data.addressCountry,
      contactName: data.contactName,
      contactEmail: data.contactEmail,
      contactWebsite: data.contactWebsite,
    };
    const next = [...clientsRef.current, newClient];
    clientsRef.current = next;
    setClients(next);
    return newClient;
  }, []);

  // Returns null on success, or an error message naming the active projects
  // that block archiving (a client cannot be archived while it still owns
  // non-archived projects).
  const archiveClient = useCallback((clientId: string): string | null => {
    const client = clientsRef.current.find(c => c.id === clientId);
    if (!client) return "Client not found.";

    const blockingProjects = projectsRef.current.filter(
      project => project.client === client.name && project.archived !== true
    );

    if (blockingProjects.length > 0) {
      const names = blockingProjects.map(project => project.name).join(", ");
      const count = blockingProjects.length;
      const noun = count === 1 ? "project" : "projects";
      const action = count === 1 ? "that project" : "those projects";
      return `${client.name} has ${count} active ${noun}: ${names}. Archive ${action} before archiving this client.`;
    }

    const next = clientsRef.current.map(c =>
      c.id === clientId ? { ...c, archived: true } : c
    );
    clientsRef.current = next;
    setClients(next);
    return null;
  }, []);

  const restoreClient = useCallback((clientId: string) => {
    const next = clientsRef.current.map(c =>
      c.id === clientId ? { ...c, archived: false } : c
    );
    clientsRef.current = next;
    setClients(next);
  }, []);

  const updateClient = useCallback((
    id: string,
    data: Partial<Omit<Client, "id" | "createdAt" | "archived">>
  ): Client | null => {
    const existing = clientsRef.current.find(c => c.id === id);
    if (!existing) return null;
    const updated: Client = { ...existing, ...data };
    const next = clientsRef.current.map(c => c.id === id ? updated : c);
    clientsRef.current = next;
    setClients(next);
    return updated;
  }, []);

  // After an archived day's tasks are edited, bring linked planned tasks'
  // stored session durations (and their timeSpent total) back in line with
  // the edited times. Saves only the planned tasks that changed, in one batch.
  const syncPlannedTaskTimeFromTasks = useCallback((editedTasks: Task[]) => {
    const durations = new Map(editedTasks.map(t => [t.id, Math.max(0, t.duration ?? 0)]));
    const now = new Date().toISOString();
    const changed: PlannedTask[] = [];
    const next = plannedTasksRef.current.map(pt => {
      let touched = false;
      const timeEntries = pt.timeEntries.map(e => {
        const duration = durations.get(e.taskId);
        if (duration === undefined || duration === e.duration) return e;
        touched = true;
        return { ...e, duration };
      });
      if (!touched) return pt;
      const updated: PlannedTask = {
        ...pt,
        timeEntries,
        timeSpent: timeEntries.reduce((sum, e) => sum + Math.max(0, e.duration), 0),
        updatedAt: now
      };
      changed.push(updated);
      return updated;
    });
    if (changed.length === 0) return;
    plannedTasksRef.current = next;
    setPlannedTasks(next);
    if (plannedLoadedRef.current) saveInBackground(dataServiceRef.current?.upsertPlannedTasks(changed));
  }, [saveInBackground]);

  // Archive management functions
  const updateArchivedDay = useCallback(async (
    dayId: string,
    updates: Partial<DayRecord>
  ) => {
    if (!dataService) return;

    // Capture original for targeted rollback on error
    const originalDay = archivedDays.find(d => d.id === dayId);
    const updatedDay = originalDay && { ...originalDay, ...updates };

    try {
      // Optimistic update - update local state immediately for responsive UI
      setArchivedDays(prev =>
        prev.map(day => (day.id === dayId ? (updatedDay ?? { ...day, ...updates }) : day))
      );

      // Then persist to database
      await dataService.updateArchivedDay(dayId, updates, updatedDay);
      if (updates.tasks) syncPlannedTaskTimeFromTasks(updates.tasks);
    } catch (error) {
      console.error('❌ Error updating archived day:', error);

      // Roll back only the affected day rather than re-fetching the entire archive
      if (originalDay) {
        setArchivedDays(prev =>
          prev.map(day => (day.id === dayId ? originalDay : day))
        );
      } else {
        const refreshedDays = await dataService.getArchivedDays();
        showFullArchive(refreshedDays);
      }

      throw error; // Re-throw so the UI can handle it
    }
  }, [dataService, archivedDays, syncPlannedTaskTimeFromTasks, showFullArchive]);

  const deleteArchivedDay = useCallback(async (dayId: string) => {
    if (!dataService) return;

    try {
      await dataService.deleteArchivedDay(dayId);
      setArchivedDays(prev => prev.filter(day => day.id !== dayId));
    } catch (error) {
      console.error('Error deleting archived day:', error);
    }
  }, [dataService]);

  // Re-inserts a day removed by deleteArchivedDay (Undo) and persists the
  // restored list. Distinct from restoreArchivedDay, which reopens an
  // archived day as the current/active day rather than undoing a delete.
  const restoreDeletedArchivedDay = useCallback(async (day: DayRecord) => {
    if (!dataService) return;

    // Captured via the setState updater (not the archivedDays closure) so a
    // stale snapshot from before the original delete settled can't reintroduce
    // a duplicate.
    let next: DayRecord[] = [];
    setArchivedDays(prev => {
      next = [...prev, day];
      return next;
    });

    try {
      await dataService.saveArchivedDays(next);
    } catch (error) {
      console.error('Error restoring deleted archived day:', error);
    }
  }, [dataService]);

  const restoreArchivedDay = useCallback((dayId: string) => {
    const dayToRestore = archivedDays.find(day => day.id === dayId);
    if (!dayToRestore) return;

    // Clear current day if any
    setDayStartTime(null);
    setCurrentTask(null);
    setTasks([]);

    // Restore the archived day as current day
    setIsDayStarted(true);
    setDayStartTime(dayToRestore.startTime);
    setTasks(dayToRestore.tasks);

    // Find the last task that doesn't have an end time (if any) and make it current
    const activeTask = dayToRestore.tasks.find(task => !task.endTime);
    if (activeTask) {
      setCurrentTask(activeTask);
    }

    // Remove from archive
    setArchivedDays(prev => prev.filter(day => day.id !== dayId));

    setIsDayUnsaved(true);

    // Persist the move: remove the archive record, then save its tasks as the
    // current day. The order matters in signed-in mode, where saving tasks that
    // are still archived is refused (see CurrentDayArchivedError). If the
    // second step fails, put the day back in the archive so nothing is lost.
    const service = dataServiceRef.current;
    if (!service) return;
    const restoredDay: CurrentDayData = {
      isDayStarted: true,
      dayStartTime: dayToRestore.startTime,
      currentTask: activeTask ?? null,
      tasks: dayToRestore.tasks
    };
    latestStateRef.current = restoredDay;
    lastDayRef.current = restoredDay;
    writeLocalCurrentDayCopy(restoredDay);
    const reportFailure = () =>
      toast({
        title: "Couldn't reopen the day",
        description: "The change didn't reach your account, where the day is still archived. Reload the app to see it.",
        variant: "destructive",
        duration: 7000
      });
    void (async () => {
      try {
        await service.deleteArchivedDay(dayId);
      } catch (error) {
        console.error('❌ Error removing the restored day from the archive:', error);
        reportFailure();
        return;
      }
      try {
        await service.saveCurrentDay(restoredDay);
        setIsDayUnsaved(false);
      } catch (error) {
        console.error('❌ Error saving the restored day:', error);
        try {
          await service.saveArchivedDays([dayToRestore]);
          reportFailure();
        } catch (rollbackError) {
          console.error('❌ Error returning the day to the archive:', rollbackError);
        }
      }
    })();
  }, [archivedDays]);

  const addBackdatedDay = useCallback(async (day: DayRecord) => {
    const updatedDays = [...archivedDays, day];
    setArchivedDays(updatedDays);

    if (dataService) {
      try {
        await dataService.saveArchivedDays(updatedDays);
        toast({
          title: "Entry Added",
          description: `${day.tasks.length} task(s) saved for ${day.date}`,
          duration: 5000
        });
      } catch (error) {
        setArchivedDays(prev => prev.filter(d => d.id !== day.id));
        toast({
          title: "Save Failed",
          description: "Could not save the backdated entry. Please try again.",
          variant: "destructive",
          duration: 7000
        });
        throw error;
      }
    }
  }, [archivedDays, dataService]);

  const addTaskToArchivedDay = useCallback(async (
    dayId: string,
    task: Task
  ) => {
    const day = archivedDays.find(d => d.id === dayId);
    if (!day) return;

    const updatedTasks = [...day.tasks, task];
    const updatedDay: Partial<DayRecord> = {
      tasks: updatedTasks,
      totalDuration: updatedTasks.reduce((total, t) => total + (t.duration || 0), 0),
    };

    await updateArchivedDay(dayId, updatedDay);

    toast({
      title: "Task Added",
      description: `"${task.title}" added to ${formatDate(day.startTime)}`,
      duration: 5000,
    });
  }, [archivedDays, updateArchivedDay]);

  // Category management functions - NO AUTOMATIC SAVING
  const changeCategories = useCallback((next: TaskCategory[]) => {
    categoriesRef.current = next;
    setCategories(next);
  }, []);

  const addCategory = useCallback((category: Omit<TaskCategory, 'id'>) => {
    const newCategory: TaskCategory = {
      ...category,
      id: crypto.randomUUID()
    };
    changeCategories([...categoriesRef.current, newCategory]);
    setHasUnsavedChanges(true);
  }, [changeCategories]);

  const updateCategory = useCallback((
    categoryId: string,
    updates: Partial<TaskCategory>
  ) => {
    changeCategories(
      categoriesRef.current.map(category =>
        category.id === categoryId ? { ...category, ...updates } : category
      )
    );
    setHasUnsavedChanges(true);
  }, [changeCategories]);

  // Deletes immediately and explicitly rather than relying on the next
  // forceSyncToDatabase()'s saveCategories() to infer the removal from a
  // full-list diff — that diff is gone (see supabaseService.saveCategories),
  // so deletion must be a single-row operation triggered by this action.
  const deleteCategory = useCallback((categoryId: string) => {
    changeCategories(categoriesRef.current.filter(category => category.id !== categoryId));
    setHasUnsavedChanges(true);
    void dataServiceRef.current?.deleteCategory(categoryId);
  }, [changeCategories]);

  // Re-inserts a category removed by deleteCategory (Undo). Persists
  // immediately via upsert so the row reappears even if it was already
  // deleted server-side by the explicit deleteCategory call above.
  const restoreDeletedCategory = useCallback((category: TaskCategory) => {
    const next = [...categoriesRef.current, category];
    changeCategories(next);
    setHasUnsavedChanges(true);
    saveInBackground(dataServiceRef.current?.saveCategories(next));
  }, [changeCategories, saveInBackground]);

  // Time adjustment function (rounds to nearest 15 minutes)
  // `updates` are other changes made at the same time. They go in this one save:
  // `updateTask` right before this would be undone, since both start from the same tasks.
  const adjustTaskTime = useCallback((taskId: string, startTime: Date, endTime?: Date, updates?: Partial<Task>) => {
    const roundedStartTime = roundToNearest15Minutes(startTime);
    // An end time before the start (typed by the user, or produced by rounding)
    // collapses to a zero-length task rather than a negative one.
    const roundedEndTime = endTime
      ? new Date(Math.max(roundToNearest15Minutes(endTime).getTime(), roundedStartTime.getTime()))
      : undefined;

    const updatedTasks = tasks.map(task =>
      task.id === taskId
        ? {
            ...task,
            ...updates,
            startTime: roundedStartTime,
            endTime: roundedEndTime,
            duration: roundedEndTime
              ? elapsedMs(roundedStartTime, roundedEndTime)
              : task.duration
          }
        : task
    );
    // Update current task if it's the one being adjusted
    const updatedCurrentTask = currentTask?.id === taskId
      ? { ...currentTask, ...updates, startTime: roundedStartTime, endTime: roundedEndTime }
      : currentTask;
    // A day never starts after its own first task: moving a task earlier than
    // the day start pulls the day start with it. Moving it later leaves the
    // day start alone, preserving any gap before the first task.
    const updatedDayStartTime =
      dayStartTime && roundedStartTime.getTime() < dayStartTime.getTime()
        ? roundedStartTime
        : dayStartTime;

    setTasks(updatedTasks);
    if (currentTask?.id === taskId) {
      setCurrentTask(updatedCurrentTask);
    }
    if (updatedDayStartTime !== dayStartTime) {
      setDayStartTime(updatedDayStartTime);
    }
    void saveDay({ isDayStarted, dayStartTime: updatedDayStartTime, currentTask: updatedCurrentTask, tasks: updatedTasks });
    if (roundedEndTime) {
      const updatedTask = updatedTasks.find(t => t.id === taskId);
      if (updatedTask) accumulatePlannedTaskTime(taskId, updatedTask.duration);
    }
  }, [tasks, currentTask, dayStartTime, isDayStarted, saveDay, accumulatePlannedTaskTime]);

  const getTotalHoursForPeriod = useCallback((startDate: Date, endDate: Date): number =>
    calcTotalHoursForPeriod(archivedDays, startDate, endDate), [archivedDays]);

  const getRevenueForPeriod = useCallback((startDate: Date, endDate: Date): number =>
    calcRevenueForPeriod(archivedDays, projects, categories, startDate, endDate), [archivedDays, projects, categories]);

  const getHoursWorkedForDay = useCallback((day: DayRecord): number =>
    calcHoursWorkedForDay(day), []);

  const getRevenueForDay = useCallback((day: DayRecord): number =>
    calcRevenueForDay(day, projects, categories), [projects, categories]);

  const getBillableHoursForDay = useCallback((day: DayRecord): number =>
    calcBillableHoursForDay(day, projects, categories), [projects, categories]);

  const getNonBillableHoursForDay = useCallback((day: DayRecord): number =>
    calcNonBillableHoursForDay(day, projects, categories), [projects, categories]);

  // These read the ref, so they include days that loadFullArchive has just added.
  const exportToCSV = useCallback((startDate?: Date, endDate?: Date): string =>
    utilExportToCSV(archivedDaysRef.current, projects, categories, user?.id || '', startDate, endDate), [projects, categories, user]);

  const exportToJSON = useCallback((startDate?: Date, endDate?: Date): string =>
    utilExportToJSON(archivedDaysRef.current, projects, categories, startDate, endDate), [projects, categories]);

  const generateInvoiceData = useCallback((
    clientName: string,
    startDate: Date,
    endDate: Date
  ): InvoiceData =>
    utilGenerateInvoiceData(archivedDaysRef.current, projects, categories, clientName, startDate, endDate), [projects, categories]);

  // Persist todos whenever todoItems changes due to a user action.
  // Uses refs so this effect doesn't recreate todo callbacks on every change.
  useEffect(() => {
    if (!todoLoadedRef.current || !dataServiceRef.current) return;
    saveInBackground(dataServiceRef.current.saveTodos(todoItems));
  }, [todoItems, saveInBackground]);

  // Keep ref in sync so planned task callbacks can read current state without closing over it.
  useEffect(() => {
    plannedTasksRef.current = plannedTasks;
  }, [plannedTasks]);

  // Stable callbacks — no todoItems in deps. Functional updates ensure each
  // callback always operates on the latest state without closing over it.
  const addTodoItem = useCallback((text: string) => {
    const trimmed = text.trim();
    if (!trimmed) return;
    const newItem: TodoItem = {
      id: `todo-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      text: trimmed,
      completed: false,
      createdAt: new Date().toISOString()
    };
    setTodoItems(prev => [...prev, newItem]);
  }, []);

  const toggleTodoItem = useCallback((id: string) => {
    setTodoItems(prev => prev.map(item => {
      if (item.id !== id) return item;
      const nowCompleted = !item.completed;
      return { ...item, completed: nowCompleted, completedAt: nowCompleted ? new Date().toISOString() : undefined };
    }));
  }, []);

  // Deletes immediately and explicitly rather than relying on the next
  // forceSyncToDatabase()'s saveTodos() to infer the removal from a
  // full-list diff — that diff is gone (see supabaseService.saveTodos), so
  // deletion must be a single-row operation triggered by this action.
  const deleteTodoItem = useCallback((id: string) => {
    setTodoItems(prev => prev.filter(item => item.id !== id));
    void dataServiceRef.current?.deleteTodo(id);
  }, []);

  const clearCompletedTodos = useCallback(() => {
    setTodoItems(prev => {
      const completedIds = prev.filter(item => item.completed).map(item => item.id);
      completedIds.forEach(id => void dataServiceRef.current?.deleteTodo(id));
      return prev.filter(item => !item.completed);
    });
  }, []);

  // === PLANNED TASKS ===

  const addPlannedTask = useCallback((data: Omit<PlannedTask, "id" | "createdAt" | "updatedAt" | "status" | "timeEntries" | "timeSpent" | "priority"> & { status?: PlannedTaskStatus; priority?: number }) => {
    const now = new Date().toISOString();
    const newTask: PlannedTask = {
      ...data,
      priority: data.priority ?? 0,
      id: `planned-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      status: data.status ?? "todo",
      timeEntries: [],
      timeSpent: 0,
      createdAt: now,
      updatedAt: now
    };
    const next = [...plannedTasksRef.current, newTask];
    plannedTasksRef.current = next;
    setPlannedTasks(next);
    if (plannedLoadedRef.current) saveInBackground(dataServiceRef.current?.upsertPlannedTask(newTask));
  }, [saveInBackground]);

  const updatePlannedTask = useCallback((id: string, updates: Partial<PlannedTask>) => {
    const now = new Date().toISOString();
    const next = plannedTasksRef.current.map(t => t.id === id ? { ...t, ...updates, updatedAt: now } : t);
    plannedTasksRef.current = next;
    setPlannedTasks(next);
    if (plannedLoadedRef.current) {
      const updated = next.find(t => t.id === id);
      if (updated) saveInBackground(dataServiceRef.current?.upsertPlannedTask(updated));
    }
  }, [saveInBackground]);

  const deletePlannedTask = useCallback((id: string) => {
    const next = plannedTasksRef.current.filter(t => t.id !== id);
    plannedTasksRef.current = next;
    setPlannedTasks(next);
    if (plannedLoadedRef.current) void dataServiceRef.current?.deletePlannedTask(id);
  }, []);

  // Re-inserts a planned task removed by deletePlannedTask (Undo), preserving
  // its original id/timestamps rather than minting a new task via addPlannedTask.
  const restoreDeletedPlannedTask = useCallback((task: PlannedTask) => {
    const next = [...plannedTasksRef.current, task];
    plannedTasksRef.current = next;
    setPlannedTasks(next);
    if (plannedLoadedRef.current) saveInBackground(dataServiceRef.current?.upsertPlannedTask(task));
  }, [saveInBackground]);

  // === INITIATIVES (planning view) ===

  const addInitiative = useCallback((data: NewInitiative): Initiative => {
    const now = new Date().toISOString();
    const newInitiative: Initiative = {
      status: "not_started",
      ...data,
      id: `initiative-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      createdAt: now,
      updatedAt: now
    };
    const next = [...initiativesRef.current, newInitiative];
    initiativesRef.current = next;
    setInitiatives(next);
    if (initiativesLoadedRef.current) saveInBackground(dataServiceRef.current?.upsertInitiative(newInitiative));
    return newInitiative;
  }, [saveInBackground]);

  const updateInitiative = useCallback((id: string, updates: Partial<Initiative>): Initiative | null => {
    const existing = initiativesRef.current.find(i => i.id === id);
    if (!existing) return null;
    const now = new Date().toISOString();
    const updated: Initiative = { ...existing, ...updates, updatedAt: now };
    const next = initiativesRef.current.map(i => i.id === id ? updated : i);
    initiativesRef.current = next;
    setInitiatives(next);
    if (initiativesLoadedRef.current) saveInBackground(dataServiceRef.current?.upsertInitiative(updated));
    return updated;
  }, [saveInBackground]);

  const deleteInitiative = useCallback((id: string) => {
    const next = initiativesRef.current.filter(i => i.id !== id);
    initiativesRef.current = next;
    setInitiatives(next);
    if (initiativesLoadedRef.current) void dataServiceRef.current?.deleteInitiative(id);
    const unlinked = clearInitiativeLinks([id]);
    if (unlinked.length > 0) clearedInitiativeLinksRef.current.set(id, unlinked);
  }, [clearInitiativeLinks]);

  // Re-inserts an initiative removed by deleteInitiative (Undo), preserving
  // its original id/timestamps rather than minting a new one via addInitiative,
  // and re-links the planned tasks the delete unlinked (unless they have been
  // linked elsewhere since).
  const restoreDeletedInitiative = useCallback((initiative: Initiative) => {
    const next = [...initiativesRef.current, initiative];
    initiativesRef.current = next;
    setInitiatives(next);
    if (initiativesLoadedRef.current) saveInBackground(dataServiceRef.current?.upsertInitiative(initiative));

    const taskIds = new Set(clearedInitiativeLinksRef.current.get(initiative.id) ?? []);
    clearedInitiativeLinksRef.current.delete(initiative.id);
    if (taskIds.size === 0) return;
    const now = new Date().toISOString();
    const relinked: PlannedTask[] = [];
    const nextTasks = plannedTasksRef.current.map(t => {
      if (!taskIds.has(t.id) || t.initiativeId) return t;
      const updated: PlannedTask = { ...t, initiativeId: initiative.id, updatedAt: now };
      relinked.push(updated);
      return updated;
    });
    if (relinked.length === 0) return;
    plannedTasksRef.current = nextTasks;
    setPlannedTasks(nextTasks);
    if (plannedLoadedRef.current) saveInBackground(dataServiceRef.current?.upsertPlannedTasks(relinked));
  }, [saveInBackground]);

  // Ends the running timed task if it belongs to one of these planned tasks.
  // Called before marking them done.
  const endActiveTaskFor = useCallback((plannedIds: string[]) => {
    const activeTask = latestStateRef.current.currentTask;
    if (!activeTask) return;
    const idSet = new Set(plannedIds);
    const isLinked = plannedTasksRef.current.some(
      t => idSet.has(t.id) && t.timeEntries.some(e => e.taskId === activeTask.id)
    );
    if (!isLinked) return;
    const endTime = new Date();
    const duration = elapsedMs(activeTask.startTime, endTime);
    const endedTask = { ...activeTask, endTime, duration };
    const updatedTasks = latestStateRef.current.tasks.map(t =>
      t.id === activeTask.id ? endedTask : t
    );
    setTasks(updatedTasks);
    setCurrentTask(null);
    void saveDay({
      isDayStarted: latestStateRef.current.isDayStarted,
      dayStartTime: latestStateRef.current.dayStartTime,
      currentTask: null,
      tasks: updatedTasks
    });
    accumulatePlannedTaskTime(activeTask.id, duration);
  }, [accumulatePlannedTaskTime, saveDay]);

  // Tasks the change would leave as they are are skipped, so they are neither
  // saved nor given a new updatedAt.
  const updatePlannedTasks = useCallback((changes: PlannedTaskChange[]): PlannedTask[] => {
    const updatesById = new Map(changes.map(c => [c.id, c.updates]));
    const isChanged = (t: PlannedTask) => {
      const updates = updatesById.get(t.id);
      return !!updates && (Object.keys(updates) as (keyof PlannedTaskChange["updates"])[])
        .some(key => updates[key] !== t[key]);
    };
    const previous = plannedTasksRef.current.filter(isChanged);
    if (previous.length === 0) return [];

    endActiveTaskFor(
      previous.filter(t => updatesById.get(t.id)?.status === "done").map(t => t.id)
    );

    const now = new Date().toISOString();
    const changed: PlannedTask[] = [];
    const next = plannedTasksRef.current.map(t => {
      if (!isChanged(t)) return t;
      const updated: PlannedTask = { ...t, ...updatesById.get(t.id), updatedAt: now };
      changed.push(updated);
      return updated;
    });
    plannedTasksRef.current = next;
    setPlannedTasks(next);
    if (plannedLoadedRef.current) saveInBackground(dataServiceRef.current?.upsertPlannedTasks(changed));
    return previous;
  }, [endActiveTaskFor, saveInBackground]);

  const movePlannedTask = useCallback((id: string, status: PlannedTaskStatus) => {
    const now = new Date().toISOString();
    // If marking done and the active timed task is linked to this planned task, end it first.
    if (status === "done") endActiveTaskFor([id]);
    const next = plannedTasksRef.current.map(t => t.id === id ? { ...t, status, updatedAt: now } : t);
    plannedTasksRef.current = next;
    setPlannedTasks(next);
    if (plannedLoadedRef.current) {
      const updated = next.find(t => t.id === id);
      if (updated) saveInBackground(dataServiceRef.current?.upsertPlannedTask(updated));
    }
  }, [endActiveTaskFor, saveInBackground]);

  // Shared by pull/add/start-day-and-pull. `day` is explicit so a freshly
  // started day (not yet reflected in state) is persisted correctly.
  // "pull" marks the planned task in_progress and links it; "add" only logs a
  // new time entry against it (resuming an already in-progress task).
  const startPlannedTaskInDay = useCallback((
    id: string,
    mode: "pull" | "add",
    day: { isDayStarted: boolean; dayStartTime: Date | null }
  ) => {
    const task = plannedTasksRef.current.find(t => t.id === id);
    if (!task) return;
    const newTaskId = beginTask(day, task.title, task.description, task.project, task.client, task.category);
    const now = new Date().toISOString();
    const date = now.slice(0, 10);
    const newEntry: PlannedTaskTimeEntry = { taskId: newTaskId, duration: 0, date };
    const updated: PlannedTask = {
      ...task,
      ...(mode === "pull" ? { status: "in_progress" as PlannedTaskStatus, linkedTaskId: newTaskId } : {}),
      timeEntries: [...task.timeEntries, newEntry],
      updatedAt: now
    };
    const next = plannedTasksRef.current.map(t => t.id === id ? updated : t);
    plannedTasksRef.current = next;
    setPlannedTasks(next);
    if (plannedLoadedRef.current) saveInBackground(dataServiceRef.current?.upsertPlannedTask(updated));
    toast({ title: mode === "pull" ? `Task started: ${task.title}` : `Resumed: ${task.title}` });
  }, [beginTask, saveInBackground]);

  const pullPlannedTaskToDay = useCallback((id: string) => {
    if (!isDayStarted) {
      toast({ title: "Start your work day first", description: "Start your day before pulling tasks." });
      return;
    }
    if (isDayStale) {
      toast({ title: "Resolve your previous day first", description: "Your previous work day is still open. Please end or discard it." });
      return;
    }
    startPlannedTaskInDay(id, "pull", { isDayStarted, dayStartTime });
  }, [isDayStarted, isDayStale, dayStartTime, startPlannedTaskInDay]);

  const addPlannedTaskToDay = useCallback((id: string) => {
    if (!isDayStarted) {
      toast({ title: "Start your work day first", description: "Start your day before adding tasks." });
      return;
    }
    if (isDayStale) {
      toast({ title: "Resolve your previous day first", description: "Your previous work day is still open. Please end or discard it." });
      return;
    }
    startPlannedTaskInDay(id, "add", { isDayStarted, dayStartTime });
  }, [isDayStarted, isDayStale, dayStartTime, startPlannedTaskInDay]);

  // Starts the day at "now" (rounded like startDay) and the planned task in one
  // step. In-progress tasks resume ("add"); everything else is pulled.
  const startDayAndPullPlannedTask = useCallback((id: string) => {
    if (isDayStarted) {
      const planned = plannedTasksRef.current.find(t => t.id === id);
      if (planned?.status === "in_progress") addPlannedTaskToDay(id);
      else pullPlannedTaskToDay(id);
      return;
    }
    if (tasks.length > 0) {
      toast({ title: "Post or discard your previous day first", description: "Your last work day has ended but hasn't been posted yet." });
      return;
    }
    const planned = plannedTasksRef.current.find(t => t.id === id);
    if (!planned || planned.status === "done") return;
    const roundedTime = roundToNearest15Minutes(new Date());
    setIsDayStarted(true);
    setDayStartTime(roundedTime);
    startPlannedTaskInDay(id, planned.status === "in_progress" ? "add" : "pull", { isDayStarted: true, dayStartTime: roundedTime });
  }, [isDayStarted, tasks.length, addPlannedTaskToDay, pullPlannedTaskToDay, startPlannedTaskInDay]);

  const importFromCSV = useCallback(async (
    csvContent: string
  ): Promise<{ success: boolean; message: string; importedCount: number }> => {
    try {
      const result = parseCSVImport(csvContent, categories);
      if (!result.success) {
        return { success: false, message: result.message, importedCount: 0 };
      }

      // Merge with existing archived days (avoid duplicates)
      const allDays = await loadFullArchive();
      if (!allDays) {
        return {
          success: false,
          message: "Your older days couldn't be loaded to check for duplicates. Nothing was added. Try again.",
          importedCount: 0
        };
      }
      const existingIds = new Set(allDays.map(day => day.id));
      const uniqueNewDays = result.newArchivedDays.filter(
        day => !existingIds.has(day.id)
      );

      const updatedArchivedDays = [...allDays, ...uniqueNewDays];
      setArchivedDays(updatedArchivedDays);

      if (dataService) {
        await dataService.saveArchivedDays(updatedArchivedDays);
      }

      return {
        success: true,
        message: `Successfully imported ${result.importedCount} tasks in ${uniqueNewDays.length} days`,
        importedCount: result.importedCount
      };
    } catch (error) {
      console.error('CSV import error:', error);
      return {
        success: false,
        message: `Import failed: ${error instanceof Error ? error.message : 'Unknown error'}`,
        importedCount: 0
      };
    }
  }, [categories, loadFullArchive, dataService]);

  const contextValue = useMemo<TimeTrackingContextType>(() => ({
    loading,
    loadFailed,
    retryLoad,
    isDayStarted,
    isDayStale,
    dayStartTime,
    currentTask,
    tasks,
    isSyncing,
    lastSyncTime,
    hasUnsavedChanges,
    refreshFromDatabase: loadCurrentDay,
    forceSyncToDatabase,
    archivedDays,
    archiveSince,
    loadFullArchive,
    todoItems,
    addTodoItem,
    toggleTodoItem,
    deleteTodoItem,
    clearCompletedTodos,
    projects,
    clients,
    categories,
    startDay,
    endDay,
    discardDay,
    startNewTask,
    updateTask,
    deleteTask,
    reopenTask,
    postDay,
    plannedTasks,
    addPlannedTask,
    updatePlannedTask,
    updatePlannedTasks,
    deletePlannedTask,
    restoreDeletedPlannedTask,
    movePlannedTask,
    pullPlannedTaskToDay,
    addPlannedTaskToDay,
    startDayAndPullPlannedTask,
    initiatives,
    addInitiative,
    updateInitiative,
    deleteInitiative,
    restoreDeletedInitiative,
    addProject,
    updateProject,
    deleteProject,
    restoreDeletedProject,
    resetProjectsToDefaults,
    archiveProject,
    restoreProject,
    addClient,
    updateClient,
    renameClientEverywhere,
    archiveClient,
    restoreClient,
    persistClients,
    persistClient,
    addCategory,
    updateCategory,
    deleteCategory,
    restoreDeletedCategory,
    updateArchivedDay,
    deleteArchivedDay,
    restoreArchivedDay,
    restoreDeletedArchivedDay,
    addBackdatedDay,
    addTaskToArchivedDay,
    adjustTaskTime,
    exportToCSV,
    exportToJSON,
    importFromCSV,
    generateInvoiceData,
    getTotalHoursForPeriod,
    getRevenueForPeriod,
    getHoursWorkedForDay,
    getRevenueForDay,
    getBillableHoursForDay,
    getNonBillableHoursForDay
  }), [
    loading,
    loadFailed,
    retryLoad,
    isDayStarted,
    isDayStale,
    dayStartTime,
    currentTask,
    tasks,
    isSyncing,
    lastSyncTime,
    hasUnsavedChanges,
    loadCurrentDay,
    forceSyncToDatabase,
    archivedDays,
    archiveSince,
    loadFullArchive,
    todoItems,
    addTodoItem,
    toggleTodoItem,
    deleteTodoItem,
    clearCompletedTodos,
    projects,
    clients,
    categories,
    startDay,
    endDay,
    discardDay,
    startNewTask,
    updateTask,
    deleteTask,
    reopenTask,
    postDay,
    plannedTasks,
    addPlannedTask,
    updatePlannedTask,
    updatePlannedTasks,
    deletePlannedTask,
    restoreDeletedPlannedTask,
    movePlannedTask,
    pullPlannedTaskToDay,
    addPlannedTaskToDay,
    startDayAndPullPlannedTask,
    initiatives,
    addInitiative,
    updateInitiative,
    deleteInitiative,
    restoreDeletedInitiative,
    addProject,
    updateProject,
    deleteProject,
    restoreDeletedProject,
    resetProjectsToDefaults,
    archiveProject,
    restoreProject,
    addClient,
    updateClient,
    renameClientEverywhere,
    archiveClient,
    restoreClient,
    persistClients,
    persistClient,
    addCategory,
    updateCategory,
    deleteCategory,
    restoreDeletedCategory,
    updateArchivedDay,
    deleteArchivedDay,
    restoreArchivedDay,
    restoreDeletedArchivedDay,
    addBackdatedDay,
    addTaskToArchivedDay,
    adjustTaskTime,
    exportToCSV,
    exportToJSON,
    importFromCSV,
    generateInvoiceData,
    getTotalHoursForPeriod,
    getRevenueForPeriod,
    getHoursWorkedForDay,
    getRevenueForDay,
    getBillableHoursForDay,
    getNonBillableHoursForDay
  ]);

  return (
    <TimeTrackingContext.Provider value={contextValue}>
      {children}
    </TimeTrackingContext.Provider>
  );
};
