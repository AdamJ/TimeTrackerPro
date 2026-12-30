import { describe, it, expect, beforeEach, vi } from "vitest";
import type { Project, Client, TodoItem, DayRecord, Initiative } from "@/contexts/TimeTrackingContext";
import type { TaskCategory } from "@/config/categories";
import type { CurrentDayData } from "@/services/dataService";

const {
	builder,
	fromMock,
	getUserMock,
	getCachedUserMock,
	getCachedProjectsMock,
	setCachedProjectsMock,
	getCachedCategoriesMock,
	setCachedCategoriesMock,
	getCachedClientsMock,
	setCachedClientsMock,
	trackDbCallMock,
	trackAuthCallMock,
	localServiceMocks
} = vi.hoisted(() => {
	const chainMethods = ["eq", "gte", "in", "or", "order", "limit", "range", "select", "upsert", "delete", "update"];
	const builder: Record<string, ReturnType<typeof vi.fn>> = {};
	chainMethods.forEach((method) => {
		builder[method] = vi.fn(() => builder);
	});
	builder.single = vi.fn(() => Promise.resolve({ data: null, error: null }));
	(builder as unknown as { then: typeof Promise.prototype.then }).then = (resolve, reject) =>
		Promise.resolve({ data: null, error: null }).then(resolve, reject);

	return {
		builder,
		fromMock: vi.fn(() => builder),
		getUserMock: vi.fn(async () => ({ data: { user: { id: "user-1" } }, error: null })),
		getCachedUserMock: vi.fn(async () => ({ id: "user-1" })),
		getCachedProjectsMock: vi.fn(() => null as Project[] | null),
		setCachedProjectsMock: vi.fn(),
		getCachedCategoriesMock: vi.fn(() => null as TaskCategory[] | null),
		setCachedCategoriesMock: vi.fn(),
		getCachedClientsMock: vi.fn(() => null as Client[] | null),
		setCachedClientsMock: vi.fn(),
		trackDbCallMock: vi.fn(),
		trackAuthCallMock: vi.fn(),
		localServiceMocks: {
			getProjects: vi.fn(async () => [] as Project[]),
			getCategories: vi.fn(async () => [] as TaskCategory[]),
			getCurrentDay: vi.fn(async () => null as CurrentDayData | null),
			saveCurrentDay: vi.fn(async (_data: CurrentDayData) => undefined),
			getArchivedDays: vi.fn(async () => [] as DayRecord[]),
			getTodos: vi.fn(async () => [] as TodoItem[]),
			getPlannedTasks: vi.fn(async () => []),
			getClients: vi.fn(async () => [] as Client[]),
			getInitiatives: vi.fn(async () => [] as Initiative[])
		}
	};
});

vi.mock("@/lib/supabase", () => ({
	supabase: { from: fromMock, auth: { getUser: getUserMock } },
	trackDbCall: trackDbCallMock,
	trackAuthCall: trackAuthCallMock,
	getCachedUser: getCachedUserMock,
	getCachedProjects: getCachedProjectsMock,
	setCachedProjects: setCachedProjectsMock,
	getCachedCategories: getCachedCategoriesMock,
	setCachedCategories: setCachedCategoriesMock,
	getCachedClients: getCachedClientsMock,
	setCachedClients: setCachedClientsMock
}));

vi.mock("@/services/localStorageService", () => ({
	LocalStorageService: vi.fn().mockImplementation(function () {
		return localServiceMocks;
	})
}));

import { SupabaseService } from "./supabaseService";
import { CurrentDayArchivedError } from "@/services/currentDayErrors";

describe("SupabaseService — upsert-only bulk saves (#215)", () => {
	let service: SupabaseService;

	beforeEach(() => {
		vi.clearAllMocks();
		getCachedUserMock.mockResolvedValue({ id: "user-1" });
		getCachedProjectsMock.mockReturnValue(null);
		getCachedCategoriesMock.mockReturnValue(null);
		getCachedClientsMock.mockReturnValue(null);
		service = new SupabaseService();
	});

	describe("saveProjects", () => {
		it("upserts a stale/partial snapshot without deleting rows missing from it", async () => {
			const projects: Project[] = [{ id: "p1", name: "Alpha", client: "Acme" }];
			await service.saveProjects(projects);

			expect(fromMock).toHaveBeenCalledWith("projects");
			expect(builder.delete).not.toHaveBeenCalled();
			expect(builder.upsert).toHaveBeenCalledWith(
				[expect.objectContaining({ id: "p1", user_id: "user-1", name: "Alpha" })],
				{ onConflict: "id" }
			);
		});

		it("is a no-op for an empty array", async () => {
			await service.saveProjects([]);
			expect(fromMock).not.toHaveBeenCalled();
		});
	});

	describe("archived projects", () => {
		const archived: Project = { id: "p1", name: "Alpha", client: "Acme", archived: true };
		const missingColumn = {
			error: { code: "PGRST204", message: "Could not find the 'archived' column of 'projects' in the schema cache" }
		};

		beforeEach(() => {
			(SupabaseService as unknown as { projectArchivedColumn: boolean | null }).projectArchivedColumn = null;
		});

		it("saves archived, and false once restored", async () => {
			await service.saveProjects([archived]);
			expect(builder.upsert).toHaveBeenLastCalledWith([expect.objectContaining({ archived: true })], { onConflict: "id" });
			await service.saveProjects([{ ...archived, archived: undefined }]);
			expect(builder.upsert).toHaveBeenLastCalledWith([expect.objectContaining({ archived: false })], { onConflict: "id" });
			expect(builder.upsert).toHaveBeenCalledTimes(2);
		});

		// It wasn't read back, so archived projects became active on the next load.
		it("reads archived back, and null as active", async () => {
			const row = { name: "Alpha", client: "Acme", hourly_rate: null, color: null, is_billable: true };
			builder.order.mockReturnValueOnce(Promise.resolve({
				data: [{ ...row, id: "p1", archived: true }, { ...row, id: "p2" }],
				error: null
			}) as never);
			expect((await service.getProjects()).map((p) => p.archived)).toEqual([true, false]);
		});

		it("retries once without the column when the migration hasn't run, then stops sending it", async () => {
			builder.upsert.mockReturnValueOnce(Promise.resolve(missingColumn) as never);
			await service.saveProjects([archived]);
			expect(builder.upsert).toHaveBeenCalledTimes(2);
			expect(builder.upsert.mock.calls[1][0][0]).not.toHaveProperty("archived");

			await service.saveProjects([{ ...archived }]);
			expect(builder.upsert).toHaveBeenCalledTimes(3);
			expect(builder.upsert.mock.calls[2][0][0]).not.toHaveProperty("archived");
		});

		it("still throws other errors", async () => {
			builder.upsert.mockReturnValueOnce(Promise.resolve({ error: { code: "42501", message: "permission denied" } }) as never);
			await expect(service.saveProjects([archived])).rejects.toMatchObject({ code: "42501" });
		});
	});

	describe("deleteProject", () => {
		it("deletes a single project by id and prunes the cache", async () => {
			getCachedProjectsMock.mockReturnValue([
				{ id: "p1", name: "Alpha", client: "Acme" },
				{ id: "p2", name: "Beta", client: "Acme" }
			]);

			await service.deleteProject("p1");

			expect(fromMock).toHaveBeenCalledWith("projects");
			expect(builder.delete).toHaveBeenCalledTimes(1);
			expect(builder.eq).toHaveBeenCalledWith("id", "p1");
			expect(builder.eq).toHaveBeenCalledWith("user_id", "user-1");
			expect(setCachedProjectsMock).toHaveBeenCalledWith(
				[{ id: "p2", name: "Beta", client: "Acme" }],
				"user-1"
			);
		});
	});

	describe("saveCategories", () => {
		it("upserts a stale/partial snapshot without deleting rows missing from it", async () => {
			const categories: TaskCategory[] = [{ id: "c1", name: "Dev", color: "#000", isBillable: true }];
			await service.saveCategories(categories);

			expect(fromMock).toHaveBeenCalledWith("categories");
			expect(builder.delete).not.toHaveBeenCalled();
			expect(builder.upsert).toHaveBeenCalledWith(
				[expect.objectContaining({ id: "c1", user_id: "user-1", name: "Dev" })],
				{ onConflict: "id" }
			);
		});

		describe("descriptions", () => {
			const described: TaskCategory = { id: "c1", name: "Dev", color: "#000", description: "Building" };

			beforeEach(() => {
				(SupabaseService as unknown as { categoryDescriptionColumn: boolean | null }).categoryDescriptionColumn = null;
			});

			// They were never sent, so a signed-in user's descriptions were gone on the next load.
			it("saves them, and null once cleared", async () => {
				await service.saveCategories([described]);
				expect(builder.upsert).toHaveBeenLastCalledWith([expect.objectContaining({ description: "Building" })], { onConflict: "id" });
				await service.saveCategories([{ ...described, description: undefined }]);
				expect(builder.upsert).toHaveBeenLastCalledWith([expect.objectContaining({ description: null })], { onConflict: "id" });
			});

			it("reads them back", async () => {
				builder.order.mockReturnValueOnce(Promise.resolve({
					data: [{ id: "c1", name: "Dev", color: "#000", is_billable: true, description: "Building" }],
					error: null
				}) as never);
				expect((await service.getCategories())[0].description).toBe("Building");
			});

			it("retries once without the column when the migration hasn't run, then stops sending it", async () => {
				builder.upsert.mockReturnValueOnce(Promise.resolve({
					error: { code: "PGRST204", message: "Could not find the 'description' column of 'categories' in the schema cache" }
				}) as never);
				await service.saveCategories([described]);
				expect(builder.upsert).toHaveBeenCalledTimes(2);
				expect(builder.upsert.mock.calls[1][0][0]).not.toHaveProperty("description");

				await service.saveCategories([{ ...described }]);
				expect(builder.upsert).toHaveBeenCalledTimes(3);
				expect(builder.upsert.mock.calls[2][0][0]).not.toHaveProperty("description");
			});
		});

		it("is a no-op for an empty array", async () => {
			await service.saveCategories([]);
			expect(fromMock).not.toHaveBeenCalled();
		});
	});

	describe("deleteCategory", () => {
		it("deletes a single category by id and prunes the cache", async () => {
			getCachedCategoriesMock.mockReturnValue([
				{ id: "c1", name: "Dev", color: "#000", isBillable: true },
				{ id: "c2", name: "Admin", color: "#111", isBillable: true }
			]);

			await service.deleteCategory("c1");

			expect(fromMock).toHaveBeenCalledWith("categories");
			expect(builder.delete).toHaveBeenCalledTimes(1);
			expect(builder.eq).toHaveBeenCalledWith("id", "c1");
			expect(builder.eq).toHaveBeenCalledWith("user_id", "user-1");
			expect(setCachedCategoriesMock).toHaveBeenCalledWith(
				[{ id: "c2", name: "Admin", color: "#111", isBillable: true }],
				"user-1"
			);
		});
	});

	describe("saveTodos", () => {
		it("upserts a stale/partial snapshot without deleting rows missing from it", async () => {
			const todos: TodoItem[] = [{ id: "t1", text: "Write report", completed: false, createdAt: "2026-06-01T00:00:00.000Z" }];
			await service.saveTodos(todos);

			expect(fromMock).toHaveBeenCalledWith("todo_items");
			expect(builder.delete).not.toHaveBeenCalled();
			expect(builder.upsert).toHaveBeenCalledWith(
				[expect.objectContaining({ id: "t1", user_id: "user-1", text: "Write report" })],
				{ onConflict: "id" }
			);
		});

		it("is a no-op for an empty array", async () => {
			await service.saveTodos([]);
			expect(fromMock).not.toHaveBeenCalled();
		});
	});

	describe("deleteTodo", () => {
		it("deletes a single todo by id", async () => {
			await service.deleteTodo("t1");

			expect(fromMock).toHaveBeenCalledWith("todo_items");
			expect(builder.delete).toHaveBeenCalledTimes(1);
			expect(builder.eq).toHaveBeenCalledWith("id", "t1");
			expect(builder.eq).toHaveBeenCalledWith("user_id", "user-1");
		});
	});

	describe("saveClients", () => {
		it("upserts a stale/partial snapshot without deleting rows missing from it", async () => {
			const clients: Client[] = [{ id: "cl1", name: "Acme", archived: false, createdAt: "2026-06-01T00:00:00.000Z" }];
			await service.saveClients(clients);

			expect(fromMock).toHaveBeenCalledWith("clients");
			expect(builder.delete).not.toHaveBeenCalled();
			expect(builder.upsert).toHaveBeenCalledWith(
				[expect.objectContaining({ id: "cl1", user_id: "user-1", name: "Acme" })],
				{ onConflict: "id" }
			);
		});

		it("is a no-op for an empty array", async () => {
			await service.saveClients([]);
			expect(fromMock).not.toHaveBeenCalled();
		});
	});

	describe("saveArchivedDays", () => {
		it("upserts a stale/partial snapshot without selecting or deleting any rows", async () => {
			const day: DayRecord = {
				id: "d1",
				date: "2026-06-01",
				tasks: [],
				totalDuration: 0,
				startTime: new Date("2026-06-01T09:00:00.000Z"),
				endTime: new Date("2026-06-01T17:00:00.000Z"),
				notes: ""
			};

			await service.saveArchivedDays([day]);

			expect(fromMock).toHaveBeenCalledWith("archived_days");
			expect(builder.select).not.toHaveBeenCalled();
			expect(builder.delete).not.toHaveBeenCalled();
			expect(builder.upsert).toHaveBeenCalledWith(
				[expect.objectContaining({ id: "d1", user_id: "user-1" })],
				{ onConflict: "id" }
			);
		});

		it("is a no-op for an empty array", async () => {
			await service.saveArchivedDays([]);
			expect(fromMock).not.toHaveBeenCalled();
		});
	});

	describe("savePlannedTasks", () => {
		it("upserts a stale/partial snapshot without deleting rows missing from it", async () => {
			await service.savePlannedTasks([{
				id: "pt1",
				title: "Plan it",
				status: "todo",
				priority: 1,
				createdAt: "2026-06-01T00:00:00.000Z",
				updatedAt: "2026-06-01T00:00:00.000Z",
				timeEntries: [],
				timeSpent: 0
			}]);

			expect(fromMock).toHaveBeenCalledWith("planned_tasks");
			expect(builder.delete).not.toHaveBeenCalled();
			expect(builder.upsert).toHaveBeenCalledWith(
				[expect.objectContaining({ id: "pt1", user_id: "user-1", title: "Plan it" })],
				{ onConflict: "id" }
			);
		});

		it("is a no-op for an empty array", async () => {
			await service.savePlannedTasks([]);
			expect(fromMock).not.toHaveBeenCalled();
		});
	});

	describe("planned task initiative links", () => {
		const linked = {
			id: "pt1",
			title: "Plan it",
			status: "todo" as const,
			priority: 0,
			initiativeId: "init-1",
			createdAt: "2026-06-01T00:00:00.000Z",
			updatedAt: "2026-06-01T00:00:00.000Z",
			timeEntries: [],
			timeSpent: 0
		};
		const missingColumn = {
			error: { code: "PGRST204", message: "Could not find the 'initiative_id' column of 'planned_tasks' in the schema cache" }
		};

		beforeEach(() => {
			(SupabaseService as unknown as { plannedTaskInitiativeColumn: boolean | null }).plannedTaskInitiativeColumn = null;
		});

		it("saves initiative_id, and null to clear a link", async () => {
			await service.upsertPlannedTask(linked);
			expect(builder.upsert).toHaveBeenCalledWith(
				expect.objectContaining({ id: "pt1", initiative_id: "init-1" }),
				{ onConflict: "id" }
			);
			await service.upsertPlannedTask({ ...linked, initiativeId: undefined });
			expect(builder.upsert).toHaveBeenLastCalledWith(
				expect.objectContaining({ initiative_id: null }),
				{ onConflict: "id" }
			);
		});

		it("retries once without the column when the migration hasn't run, then stops sending it", async () => {
			builder.upsert.mockReturnValueOnce(Promise.resolve(missingColumn) as never);
			await service.savePlannedTasks([linked]);
			expect(builder.upsert).toHaveBeenCalledTimes(2);
			expect(builder.upsert.mock.calls[1][0][0]).not.toHaveProperty("initiative_id");

			await service.upsertPlannedTask(linked);
			expect(builder.upsert).toHaveBeenCalledTimes(3);
			expect(builder.upsert.mock.calls[2][0]).not.toHaveProperty("initiative_id");
		});

		it("still throws other errors", async () => {
			builder.upsert.mockReturnValueOnce(Promise.resolve({ error: { code: "42501", message: "permission denied" } }) as never);
			await expect(service.upsertPlannedTask(linked)).rejects.toMatchObject({ code: "42501" });
			expect(builder.upsert).toHaveBeenCalledTimes(1);
		});

		it("reads initiative_id back as initiativeId", async () => {
			builder.order.mockReturnValueOnce(builder).mockReturnValueOnce(Promise.resolve({
				data: [{
					id: "pt1", title: "Plan it", description: null, status: "todo", project_name: null,
					client: null, category_id: null, priority: 0, linked_task_id: null, initiative_id: "init-1",
					time_entries: [], time_spent: 0, created_at: linked.createdAt, updated_at: linked.updatedAt
				}],
				error: null
			}) as never);
			const [task] = await service.getPlannedTasks();
			expect(task.initiativeId).toBe("init-1");
		});
	});

	describe("saveInitiatives", () => {
		it("upserts a stale/partial snapshot without deleting rows missing from it", async () => {
			const initiatives: Initiative[] = [{
				id: "i1", projectId: "proj-1", name: "Redesign onboarding", goal: "g",
				status: "in_progress", deadlineType: "date", deadlineDate: "2026-12-15",
				createdAt: "2026-10-01T00:00:00.000Z", updatedAt: "2026-10-01T00:00:00.000Z"
			}];
			await service.saveInitiatives(initiatives);

			expect(fromMock).toHaveBeenCalledWith("planning_initiatives");
			expect(builder.delete).not.toHaveBeenCalled();
			expect(builder.upsert).toHaveBeenCalledWith(
				[expect.objectContaining({ id: "i1", user_id: "user-1", project_id: "proj-1", name: "Redesign onboarding" })],
				{ onConflict: "id" }
			);
		});

		it("is a no-op for an empty array", async () => {
			await service.saveInitiatives([]);
			expect(fromMock).not.toHaveBeenCalledWith("planning_initiatives");
		});
	});

	describe("upsertInitiative / deleteInitiative", () => {
		it("upserts a single initiative row", async () => {
			const initiative: Initiative = {
				id: "i2", projectId: "proj-1", name: "Design system v3", goal: "g",
				status: "not_started", deadlineType: "quarter", deadlineQuarter: 1, deadlineYear: 2027,
				createdAt: "2026-10-01T00:00:00.000Z", updatedAt: "2026-10-01T00:00:00.000Z"
			};
			await service.upsertInitiative(initiative);

			expect(builder.upsert).toHaveBeenCalledWith(
				expect.objectContaining({ id: "i2", deadline_quarter: 1, deadline_year: 2027, start_date: null }),
				{ onConflict: "id" }
			);
		});

		it("persists the start date as start_date", async () => {
			await service.upsertInitiative({
				id: "i3", projectId: "proj-1", name: "n", goal: "g", status: "not_started",
				startDate: "2026-11-03", deadlineType: "date", deadlineDate: "2026-12-15",
				createdAt: "2026-10-01T00:00:00.000Z", updatedAt: "2026-10-01T00:00:00.000Z"
			});
			expect(builder.upsert).toHaveBeenCalledWith(
				expect.objectContaining({ id: "i3", start_date: "2026-11-03" }),
				{ onConflict: "id" }
			);
		});

		it("deletes a single initiative row scoped to the user", async () => {
			await service.deleteInitiative("i2");
			expect(builder.delete).toHaveBeenCalled();
			expect(builder.eq).toHaveBeenCalledWith("id", "i2");
		});
	});
});

describe("SupabaseService — getCurrentDay / saveCurrentDay", () => {
	let service: SupabaseService;

	beforeEach(() => {
		vi.clearAllMocks();
		getCachedUserMock.mockResolvedValue({ id: "user-1" });
		getCachedProjectsMock.mockReturnValue(null);
		getCachedCategoriesMock.mockReturnValue(null);
		getCachedClientsMock.mockReturnValue(null);
		builder.single.mockResolvedValue({ data: null, error: null });
		(builder as unknown as { then: typeof Promise.prototype.then }).then = (resolve, reject) =>
			Promise.resolve({ data: null, error: null }).then(resolve, reject);
		service = new SupabaseService();
	});

	describe("getCurrentDay", () => {
		it("returns null when there is neither a current-day row nor current tasks", async () => {
			builder.single.mockResolvedValueOnce({ data: null, error: { code: "PGRST116", message: "no rows" } });

			const result = await service.getCurrentDay();

			expect(result).toBeNull();
		});

		it("maps the current-day row and its tasks into CurrentDayData", async () => {
			builder.single.mockResolvedValueOnce({
				data: { is_day_started: true, day_start_time: "2026-06-01T09:00:00.000Z", current_task_id: "t1" },
				error: null
			});
			(builder as unknown as { then: typeof Promise.prototype.then }).then = (resolve, reject) =>
				Promise.resolve({
					data: [
						{ id: "t1", title: "Write report", start_time: "2026-06-01T09:00:00.000Z", end_time: null }
					],
					error: null
				}).then(resolve, reject);

			const result = await service.getCurrentDay();

			expect(result?.isDayStarted).toBe(true);
			expect(result?.tasks).toHaveLength(1);
			expect(result?.tasks[0]).toMatchObject({ id: "t1", title: "Write report" });
			expect(result?.currentTask?.id).toBe("t1");
		});

		it("throws when the current-day query errors with a code other than PGRST116", async () => {
			builder.single.mockResolvedValueOnce({ data: null, error: { code: "500", message: "db down" } });

			await expect(service.getCurrentDay()).rejects.toMatchObject({ code: "500" });
		});

		it("throws when the tasks query errors", async () => {
			builder.single.mockResolvedValueOnce({ data: null, error: { code: "PGRST116", message: "no rows" } });
			(builder as unknown as { then: typeof Promise.prototype.then }).then = (resolve, reject) =>
				Promise.resolve({ data: null, error: { message: "tasks query failed" } }).then(resolve, reject);

			await expect(service.getCurrentDay()).rejects.toMatchObject({ message: "tasks query failed" });
		});
	});

	describe("saveCurrentDay", () => {
		const baseData: CurrentDayData = {
			isDayStarted: true,
			dayStartTime: new Date("2026-06-01T09:00:00.000Z"),
			currentTask: null,
			tasks: []
		};

		it("upserts current_day state and deletes all current tasks when tasks is empty", async () => {
			await service.saveCurrentDay(baseData);

			expect(fromMock).toHaveBeenCalledWith("current_day");
			expect(builder.upsert).toHaveBeenCalledWith(
				expect.objectContaining({ user_id: "user-1", is_day_started: true })
			);
			expect(fromMock).toHaveBeenCalledWith("tasks");
			expect(builder.delete).toHaveBeenCalledTimes(1);
			expect(builder.eq).toHaveBeenCalledWith("is_current", true);
		});

		it("throws when the current_day upsert errors, without touching the tasks table", async () => {
			(builder as unknown as { then: typeof Promise.prototype.then }).then = (resolve, reject) =>
				Promise.resolve({ data: null, error: { message: "upsert failed" } }).then(resolve, reject);

			await expect(service.saveCurrentDay(baseData)).rejects.toMatchObject({ message: "upsert failed" });
			expect(builder.delete).not.toHaveBeenCalled();
		});

		it("deletes obsolete tasks and upserts the remaining/new ones when tasks is non-empty", async () => {
			(builder as unknown as { then: typeof Promise.prototype.then }).then = (resolve, reject) =>
				Promise.resolve({ data: [{ id: "old1" }, { id: "keep1" }], error: null }).then(resolve, reject);

			const dataWithTasks: CurrentDayData = {
				...baseData,
				tasks: [
					{
						id: "keep1",
						title: "Keep me",
						startTime: new Date("2026-06-01T09:00:00.000Z")
					}
				]
			};

			await service.saveCurrentDay(dataWithTasks);

			expect(builder.delete).toHaveBeenCalledTimes(1);
			expect(builder.in).toHaveBeenCalledWith("id", ["old1"]);
			expect(builder.upsert).toHaveBeenCalledWith(
				[expect.objectContaining({ id: "keep1", user_id: "user-1", title: "Keep me" })],
				{ onConflict: "id" }
			);
		});

		// Regression: a stale device (e.g. an iPhone PWA resumed after the day
		// was archived on desktop) re-saving its old day used to flip the
		// archived task rows back to is_current = true, so a later Discard
		// deleted them from the archive.
		it("refuses to save, writing nothing, when an incoming task is already archived", async () => {
			(builder as unknown as { then: typeof Promise.prototype.then }).then = (resolve, reject) =>
				Promise.resolve({ data: [{ id: "t1", is_current: false }], error: null }).then(resolve, reject);

			const staleDay: CurrentDayData = {
				...baseData,
				tasks: [{ id: "t1", title: "Archived elsewhere", startTime: new Date("2026-06-01T09:00:00.000Z") }]
			};

			await expect(service.saveCurrentDay(staleDay)).rejects.toBeInstanceOf(CurrentDayArchivedError);
			expect(builder.or).toHaveBeenCalledWith('is_current.eq.true,id.in.("t1")');
			expect(builder.upsert).not.toHaveBeenCalled();
			expect(builder.delete).not.toHaveBeenCalled();
		});
	});
});

// checkNewSchema is private — accessed here via an untyped cast rather than an
// intersection type, since intersecting a class instance with an object type
// that redeclares one of its private members collapses that member to `never`.
function callCheckNewSchema(instance: SupabaseService): Promise<boolean> {
	// eslint-disable-next-line @typescript-eslint/no-explicit-any
	return (instance as any).checkNewSchema();
}

describe("SupabaseService — getArchivedDays pagination", () => {
	let service: SupabaseService;

	const makeTask = (n: number) => ({
		id: `t${String(n).padStart(5, "0")}`,
		title: `Task ${n}`,
		start_time: "2026-10-01T09:00:00.000Z",
		end_time: null,
		day_record_id: "day-1"
	});

	beforeEach(() => {
		vi.clearAllMocks();
		getCachedUserMock.mockResolvedValue({ id: "user-1" });
		service = new SupabaseService();
	});

	// Regression: PostgREST caps a response at 1000 rows, so the unpaginated
	// tasks query dropped the newest archived tasks once the table exceeded it.
	it("pages through tasks so archived days keep tasks beyond the 1000-row cap", async () => {
		const pages = [
			{ data: [{ id: "day-1", date: "Thu Oct 01 2026", total_duration: 0, start_time: "2026-10-01T09:00:00.000Z", end_time: "2026-10-01T17:00:00.000Z" }], error: null },
			{ data: Array.from({ length: 1000 }, (_, i) => makeTask(i)), error: null },
			{ data: Array.from({ length: 29 }, (_, i) => makeTask(1000 + i)), error: null }
		];
		let call = 0;
		(builder as unknown as { then: typeof Promise.prototype.then }).then = (resolve, reject) =>
			Promise.resolve(pages[call++]).then(resolve, reject);

		const result = await service.getArchivedDays();

		expect(result).toHaveLength(1);
		expect(result[0].tasks).toHaveLength(1029);
		expect(builder.range).toHaveBeenCalledWith(0, 999);
		expect(builder.range).toHaveBeenCalledWith(1000, 1999);
		expect(builder.range).toHaveBeenCalledTimes(2);
	});

	it("stops after a single request when the first page is not full", async () => {
		const pages = [
			{ data: [{ id: "day-1", date: "Thu Oct 01 2026", total_duration: 0, start_time: "2026-10-01T09:00:00.000Z", end_time: "2026-10-01T17:00:00.000Z" }], error: null },
			{ data: [makeTask(1)], error: null }
		];
		let call = 0;
		(builder as unknown as { then: typeof Promise.prototype.then }).then = (resolve, reject) =>
			Promise.resolve(pages[call++]).then(resolve, reject);

		const result = await service.getArchivedDays();

		expect(result[0].tasks).toHaveLength(1);
		expect(builder.range).toHaveBeenCalledTimes(1);
	});
});

describe("SupabaseService — getRecentArchivedDays", () => {
	const since = new Date("2026-12-16T05:00:00.000Z");
	const answer = (...pages: unknown[]) => {
		let call = 0;
		(builder as unknown as { then: typeof Promise.prototype.then }).then = (resolve, reject) =>
			Promise.resolve({ data: pages[call++], error: null }).then(resolve, reject);
	};
	const row = { id: "day-1", date: "Thu Dec 17 2026", total_duration: 0, start_time: "2026-12-17T14:00:00.000Z", end_time: "2026-12-17T22:00:00.000Z" };

	beforeEach(() => {
		vi.clearAllMocks();
		getCachedUserMock.mockResolvedValue({ id: "user-1" });
	});

	it("asks only for days since the date, and for every task of those days", async () => {
		answer([row], [{ id: "t1", title: "Task", start_time: row.start_time, end_time: null, day_record_id: "day-1" }]);

		const days = await new SupabaseService().getRecentArchivedDays(since);

		expect(builder.gte.mock.calls).toEqual([["start_time", since.toISOString()]]);
		expect(builder.in.mock.calls).toEqual([["day_record_id", ["day-1"]]]);
		expect(days[0].tasks.map((task) => task.id)).toEqual(["t1"]);
	});

	it("makes one request when there are no recent days", async () => {
		answer([]);

		expect(await new SupabaseService().getRecentArchivedDays(since)).toEqual([]);
		expect(fromMock).toHaveBeenCalledTimes(1);
	});
});

describe("SupabaseService — schema detection (checkNewSchema)", () => {
	let service: SupabaseService;

	beforeEach(() => {
		vi.clearAllMocks();
		getUserMock.mockResolvedValue({ data: { user: { id: "user-1" } }, error: null });
		builder.limit.mockReturnValue(builder);
		(builder as unknown as { then: typeof Promise.prototype.then }).then = (resolve, reject) =>
			Promise.resolve({ data: [], error: null }).then(resolve, reject);
		// Reset the class-level cache so each test observes a fresh schema check.
		(SupabaseService as unknown as { schemaChecked: boolean }).schemaChecked = false;
		(SupabaseService as unknown as { globalSchemaResult: boolean | null }).globalSchemaResult = null;
		service = new SupabaseService();
	});

	it("returns true when the current_day table query succeeds", async () => {
		const result = await callCheckNewSchema(service);
		expect(result).toBe(true);
	});

	it("returns false when the current_day table query errors (schema not present)", async () => {
		(builder as unknown as { then: typeof Promise.prototype.then }).then = (resolve, reject) =>
			Promise.resolve({ data: null, error: { message: "relation does not exist" } }).then(resolve, reject);

		const result = await callCheckNewSchema(service);
		expect(result).toBe(false);
	});

	it("returns false without querying when there is no authenticated user", async () => {
		getUserMock.mockResolvedValueOnce({ data: { user: null }, error: null });

		const result = await callCheckNewSchema(service);

		expect(result).toBe(false);
		expect(fromMock).not.toHaveBeenCalled();
	});

	it("caches the result across instances via the class-level cache", async () => {
		await callCheckNewSchema(service);
		fromMock.mockClear();

		const secondInstance = new SupabaseService();
		const result = await callCheckNewSchema(secondInstance);

		expect(result).toBe(true);
		expect(fromMock).not.toHaveBeenCalled();
	});
});

describe("SupabaseService — migrateFromLocalStorage", () => {
	let service: SupabaseService;

	beforeEach(() => {
		vi.clearAllMocks();
		getCachedUserMock.mockResolvedValue({ id: "user-1" });
		getCachedProjectsMock.mockReturnValue(null);
		getCachedCategoriesMock.mockReturnValue(null);
		getCachedClientsMock.mockReturnValue(null);
		builder.single.mockResolvedValue({ data: null, error: null });
		(builder as unknown as { then: typeof Promise.prototype.then }).then = (resolve, reject) =>
			Promise.resolve({ data: [], error: null }).then(resolve, reject);

		localServiceMocks.getProjects.mockResolvedValue([]);
		localServiceMocks.getCategories.mockResolvedValue([]);
		localServiceMocks.getCurrentDay.mockResolvedValue(null);
		localServiceMocks.getArchivedDays.mockResolvedValue([]);
		localServiceMocks.getTodos.mockResolvedValue([]);
		localServiceMocks.getPlannedTasks.mockResolvedValue([]);
		localServiceMocks.getClients.mockResolvedValue([]);

		service = new SupabaseService();
	});

	it("returns true and makes no writes when localStorage has no data at all", async () => {
		const result = await service.migrateFromLocalStorage();

		expect(result).toBe(true);
		expect(builder.upsert).not.toHaveBeenCalled();
	});

	it("migrates local projects straight through when the account has no existing remote data", async () => {
		const projects: Project[] = [{ id: "p1", name: "Alpha", client: "Acme" }];
		localServiceMocks.getProjects.mockResolvedValue(projects);

		const result = await service.migrateFromLocalStorage();

		expect(result).toBe(true);
		expect(fromMock).toHaveBeenCalledWith("projects");
		expect(builder.upsert).toHaveBeenCalledWith(
			[expect.objectContaining({ id: "p1", user_id: "user-1", name: "Alpha" })],
			{ onConflict: "id" }
		);
	});

	it("migrates only clients whose name doesn't already exist remotely, and does so last", async () => {
		localServiceMocks.getClients.mockResolvedValue([
			{ id: "cl1", name: "Acme", archived: false, createdAt: "2026-06-01T00:00:00.000Z" },
			{ id: "cl2", name: "Globex", archived: false, createdAt: "2026-06-01T00:00:00.000Z" }
		] satisfies Client[]);
		// getClients() (remote, via the base service) resolves through the shared
		// builder `then` — return one client ("Acme") that already exists remotely.
		(builder as unknown as { then: typeof Promise.prototype.then }).then = (resolve, reject) =>
			Promise.resolve({ data: [{ id: "cl1", name: "Acme", archived: false, created_at: "2026-06-01T00:00:00.000Z" }], error: null }).then(resolve, reject);

		const result = await service.migrateFromLocalStorage();

		expect(result).toBe(true);
		expect(fromMock).toHaveBeenCalledWith("clients");
	});

	it("drops a stale local day whose tasks are already archived instead of re-uploading it", async () => {
		localServiceMocks.getCurrentDay.mockResolvedValue({
			isDayStarted: true,
			dayStartTime: new Date("2026-06-01T09:00:00.000Z"),
			currentTask: null,
			tasks: [
				{ id: "t1", title: "One", startTime: new Date("2026-06-01T09:00:00.000Z") },
				{ id: "t2", title: "Two", startTime: new Date("2026-06-01T10:00:00.000Z") }
			]
		});
		builder.single.mockResolvedValue({ data: { is_day_started: false, day_start_time: null, current_task_id: null }, error: null });
		// Every tasks read sees t1 already archived by another device.
		(builder as unknown as { then: typeof Promise.prototype.then }).then = (resolve, reject) =>
			Promise.resolve({ data: [{ id: "t1", is_current: false }], error: null }).then(resolve, reject);

		const result = await service.migrateFromLocalStorage();

		expect(result).toBe(true);
		expect(fromMock).not.toHaveBeenCalledWith("current_day", expect.anything());
		expect(builder.upsert).not.toHaveBeenCalledWith(
			expect.arrayContaining([expect.objectContaining({ id: "t1", is_current: true })]),
			expect.anything()
		);
		expect(localServiceMocks.saveCurrentDay).toHaveBeenCalledWith({
			isDayStarted: false,
			dayStartTime: null,
			currentTask: null,
			tasks: []
		});
	});

	it("returns false instead of throwing when an unexpected error occurs during migration", async () => {
		localServiceMocks.getProjects.mockRejectedValue(new Error("localStorage read failed"));

		const result = await service.migrateFromLocalStorage();

		expect(result).toBe(false);
	});
});

describe("SupabaseService — recoverLocalCurrentDay", () => {
	let service: SupabaseService;
	const dayStart = new Date("2026-06-01T09:00:00.000Z");
	const twoTaskDay: CurrentDayData = {
		isDayStarted: true,
		dayStartTime: dayStart,
		currentTask: null,
		tasks: [
			{ id: "t1", title: "One", startTime: dayStart },
			{ id: "t2", title: "Two", startTime: new Date("2026-06-01T10:00:00.000Z") }
		]
	};

	beforeEach(() => {
		vi.clearAllMocks();
		getCachedUserMock.mockResolvedValue({ id: "user-1" });
		builder.single.mockResolvedValue({ data: null, error: null });
		(builder as unknown as { then: typeof Promise.prototype.then }).then = (resolve, reject) =>
			Promise.resolve({ data: [], error: null }).then(resolve, reject);
		localServiceMocks.getCurrentDay.mockResolvedValue(null);
		service = new SupabaseService();
	});

	it("makes no backend calls when there is no local crash copy", async () => {
		const result = await service.recoverLocalCurrentDay(null);

		expect(result).toBe(true);
		expect(fromMock).not.toHaveBeenCalled();
	});

	it("makes no backend calls when the server day already has as many tasks", async () => {
		localServiceMocks.getCurrentDay.mockResolvedValue(twoTaskDay);

		const result = await service.recoverLocalCurrentDay(twoTaskDay);

		expect(result).toBe(true);
		expect(fromMock).not.toHaveBeenCalled();
	});

	it("uploads a crash copy that holds more tasks than the server day", async () => {
		localServiceMocks.getCurrentDay.mockResolvedValue(twoTaskDay);

		const result = await service.recoverLocalCurrentDay({ ...twoTaskDay, tasks: twoTaskDay.tasks.slice(0, 1) });

		expect(result).toBe(true);
		expect(fromMock).toHaveBeenCalledWith("current_day");
		expect(builder.upsert).toHaveBeenCalledWith(
			expect.arrayContaining([expect.objectContaining({ id: "t2", is_current: true })]),
			expect.anything()
		);
	});

	it("clears a crash copy whose tasks were archived elsewhere instead of uploading it", async () => {
		localServiceMocks.getCurrentDay.mockResolvedValue(twoTaskDay);
		(builder as unknown as { then: typeof Promise.prototype.then }).then = (resolve, reject) =>
			Promise.resolve({ data: [{ id: "t1", is_current: false }], error: null }).then(resolve, reject);

		const result = await service.recoverLocalCurrentDay(null);

		expect(result).toBe(true);
		expect(builder.upsert).not.toHaveBeenCalledWith(
			expect.arrayContaining([expect.objectContaining({ id: "t1", is_current: true })]),
			expect.anything()
		);
		expect(localServiceMocks.saveCurrentDay).toHaveBeenCalledWith({
			isDayStarted: false,
			dayStartTime: null,
			currentTask: null,
			tasks: []
		});
	});

	it("returns false instead of throwing when the local read fails", async () => {
		localServiceMocks.getCurrentDay.mockRejectedValue(new Error("localStorage read failed"));

		expect(await service.recoverLocalCurrentDay(null)).toBe(false);
	});
});

// An unchanged device used to send every list on each reconnect, undoing newer
// edits and bringing back rows deleted on another device.
describe("SupabaseService: saves only what changed", () => {
	let service: SupabaseService;
	const start = new Date("2026-06-01T09:00:00.000Z");
	const respond = (data: unknown) => {
		(builder as unknown as { then: typeof Promise.prototype.then }).then = (resolve, reject) =>
			Promise.resolve({ data, error: null }).then(resolve, reject);
	};
	const sentIds = () => (builder.upsert.mock.calls.at(-1)?.[0] as { id: string }[]).map(row => row.id);

	beforeEach(() => {
		vi.clearAllMocks();
		getCachedUserMock.mockResolvedValue({ id: "user-1" });
		getCachedProjectsMock.mockReturnValue(null);
		getCachedCategoriesMock.mockReturnValue(null);
		getCachedClientsMock.mockReturnValue(null);
		respond([]);
		service = new SupabaseService();
	});

	it("sends nothing for a loaded list, then only the edited row, once", async () => {
		respond([{ id: "p1", name: "Alpha", client: "Acme" }, { id: "p2", name: "Beta", client: "Acme" }]);
		const [alpha, beta] = await service.getProjects();
		await service.saveProjects([alpha, beta]);
		expect(builder.upsert).not.toHaveBeenCalled();

		const edited = [alpha, { ...beta, hourlyRate: 90 }];
		await service.saveProjects(edited);
		expect(sentIds()).toEqual(["p2"]);
		await service.saveProjects(edited);
		expect(builder.upsert).toHaveBeenCalledOnce();
	});

	it("sends a row again after a failed save, and after Undo of a delete", async () => {
		const todo: TodoItem = { id: "a", text: "Call Sam", completed: false, createdAt: start.toISOString() };
		builder.upsert.mockReturnValueOnce(Promise.resolve({ error: { message: "down" } }) as never);
		await expect(service.saveTodos([todo])).rejects.toBeTruthy();
		await service.saveTodos([todo]);
		expect(builder.upsert).toHaveBeenCalledTimes(2);

		await service.deleteTodo("a");
		await service.saveTodos([todo]);
		expect(builder.upsert).toHaveBeenCalledTimes(3);
	});

	it("doesn't resend a day that updateArchivedDay stored", async () => {
		const day: DayRecord = { id: "d1", date: "x", tasks: [], totalDuration: 0, startTime: start, endTime: start };
		await service.saveArchivedDays([day]);
		const updated = { ...day, notes: "New" };
		await service.updateArchivedDay("d1", { notes: "New" }, updated);
		builder.upsert.mockClear();
		await service.saveArchivedDays([updated]);
		expect(builder.upsert).not.toHaveBeenCalled();
	});

	describe("the open day", () => {
		const task = (id: string) => ({ id, title: id, startTime: start });
		const day = (tasks: CurrentDayData["tasks"]): CurrentDayData => ({
			isDayStarted: true, dayStartTime: start, currentTask: null, tasks
		});
		const current = (...ids: string[]) => ids.map(id => ({ id, is_current: true }));

		it("isn't sent again unchanged", async () => {
			const open = day([task("t1")]);
			await service.saveCurrentDay(open);
			fromMock.mockClear();
			await service.saveCurrentDay({ ...open });
			expect(fromMock).not.toHaveBeenCalled();
		});

		it("sends only the new task, and leaves one added on another device alone", async () => {
			const t1 = task("t1");
			await service.saveCurrentDay(day([t1]));
			respond(current("t1", "other-device"));
			await service.saveCurrentDay(day([t1, task("t2")]));
			expect(sentIds()).toEqual(["t2"]);
			expect(builder.delete).not.toHaveBeenCalled();
		});

		it("still deletes a task removed here", async () => {
			const [t1, t2] = [task("t1"), task("t2")];
			await service.saveCurrentDay(day([t1, t2]));
			respond(current("t1", "t2"));
			await service.saveCurrentDay(day([t1]));
			expect(builder.in).toHaveBeenCalledWith("id", ["t2"]);
		});

		it("sends every task when an archived day is reopened", async () => {
			const tasks = [task("t1"), task("t2")];
			await service.saveCurrentDay(day(tasks));
			await service.saveArchivedDays([{ id: "d1", date: "x", tasks, totalDuration: 0, startTime: start, endTime: start }]);
			await service.deleteArchivedDay("d1");
			await service.saveCurrentDay(day(tasks));
			expect(sentIds()).toEqual(["t1", "t2"]);
		});
	});
});
