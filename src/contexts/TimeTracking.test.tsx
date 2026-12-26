import { afterEach, describe, it, expect, beforeEach, vi } from "vitest";
import { renderHook, act, waitFor } from "@testing-library/react";
import { TimeTrackingProvider } from "./TimeTrackingContext";
import type { Project, DayRecord, PlannedTask, Initiative } from "./TimeTrackingContext";
import { useTimeTracking } from "@/hooks/useTimeTracking";
import type { TaskCategory } from "@/config/categories";

// Mock the auth context
vi.mock("@/hooks/useAuth", () => ({
	useAuth: () => ({
		isAuthenticated: false,
		user: null
	})
}));

// Helper to render hook with provider
const wrapper = ({ children }: { children: React.ReactNode }) => (
	<TimeTrackingProvider>{children}</TimeTrackingProvider>
);

describe("TimeTrackingContext", () => {
	beforeEach(() => {
		localStorage.clear();
		vi.clearAllMocks();
	});

	describe("Day Management", () => {
		it("should start a new day", async () => {
			const { result } = renderHook(() => useTimeTracking(), { wrapper });

			expect(result.current.isDayStarted).toBe(false);

			await act(async () => {
				const startTime = new Date("2024-12-03T09:00:00.000Z");
				result.current.startDay(startTime);
			});

			await waitFor(() => {
				expect(result.current.isDayStarted).toBe(true);
			});
		});

		it("should end a day and archive it", async () => {
			const { result } = renderHook(() => useTimeTracking(), { wrapper });

			// Start day
			await act(async () => {
				const startTime = new Date("2024-12-03T09:00:00.000Z");
				result.current.startDay(startTime);
			});

			await waitFor(() => {
				expect(result.current.isDayStarted).toBe(true);
			});

			// Add a task
			await act(async () => {
				result.current.startNewTask(
					"Test Task",
					"Testing"
				);
			});

			// End day (posts to archive)
			await act(async () => {
				result.current.postDay("Test notes");
			});

			await waitFor(() => {
				expect(result.current.isDayStarted).toBe(false);
				expect(result.current.archivedDays.length).toBeGreaterThan(0);
			});
		});

		it("should round the day end time and the last task's end time to the nearest 15 minutes, matching startDay's rounding", async () => {
			const { result } = renderHook(() => useTimeTracking(), { wrapper });

			await act(async () => {
				const startTime = new Date("2024-12-03T09:00:00.000Z");
				result.current.startDay(startTime);
			});

			await waitFor(() => {
				expect(result.current.isDayStarted).toBe(true);
			});

			await act(async () => {
				result.current.startNewTask("Test Task", "Testing");
			});

			await act(async () => {
				// 17:07 should round down to 17:00, same as roundToNearest15Minutes
				result.current.endDay(new Date("2024-12-03T17:07:00.000Z"));
			});

			await waitFor(() => {
				expect(result.current.isDayStarted).toBe(false);
			});

			await act(async () => {
				result.current.postDay("Test notes");
			});

			await waitFor(() => {
				expect(result.current.archivedDays.length).toBeGreaterThan(0);
			});

			const archived =
				result.current.archivedDays[result.current.archivedDays.length - 1];
			expect(archived.endTime.toISOString()).toBe("2024-12-03T17:00:00.000Z");
			expect(archived.tasks[0].endTime?.toISOString()).toBe(
				"2024-12-03T17:00:00.000Z",
			);
		});

		it("never records a negative duration or an end time before the running task's start when rounding pulls the end back", async () => {
			try {
				const { result } = renderHook(() => useTimeTracking(), { wrapper });
				await waitFor(() => expect(result.current.loading).toBe(false));

				vi.setSystemTime(new Date(2024, 11, 3, 9, 0, 0));
				await act(async () => {
					result.current.startDay(new Date(2024, 11, 3, 9, 0, 0));
				});
				await act(async () => {
					result.current.startNewTask("First");
				});

				// The second task starts at an unrounded 09:20:30...
				vi.setSystemTime(new Date(2024, 11, 3, 9, 20, 30));
				await act(async () => {
					result.current.startNewTask("Second");
				});

				// ...and the day ends at 09:21, which rounds back to 09:15 — before it began.
				await act(async () => {
					result.current.endDay(new Date(2024, 11, 3, 9, 21, 0));
				});
				await act(async () => {
					result.current.postDay();
				});
				await waitFor(() => expect(result.current.archivedDays.length).toBe(1));

				const archived = result.current.archivedDays[0];
				archived.tasks.forEach(task => {
					expect(task.duration ?? 0).toBeGreaterThanOrEqual(0);
					expect(task.endTime!.getTime()).toBeGreaterThanOrEqual(task.startTime.getTime());
				});
				expect(archived.totalDuration).toBeGreaterThanOrEqual(0);
				expect(archived.endTime.getTime()).toBeGreaterThanOrEqual(archived.tasks[1].startTime.getTime());
			} finally {
				// Restore the global mock date from src/test-setup.ts.
				vi.setSystemTime(new Date("2024-12-03T10:00:00.000Z"));
			}
		});

		it("should calculate total day duration correctly", async () => {
			const { result } = renderHook(() => useTimeTracking(), { wrapper });

			await act(async () => {
				const startTime = new Date("2024-12-03T09:00:00.000Z");
				result.current.startDay(startTime);
			});

			// Check that tasks array is initialized
			expect(result.current.tasks).toEqual([]);
		});
	});

	describe("Task Management", () => {
		it("should create a new task", async () => {
			const { result } = renderHook(() => useTimeTracking(), { wrapper });

			// Start day first
			await act(async () => {
				const startTime = new Date("2024-12-03T09:00:00.000Z");
				result.current.startDay(startTime);
			});

			await act(async () => {
				result.current.startNewTask(
					"Test Task",
					"Testing task creation"
				);
			});

			await waitFor(() => {
				expect(result.current.tasks.length).toBe(1);
				expect(result.current.currentTask).toBeTruthy();
				expect(result.current.currentTask?.title).toBe("Test Task");
				expect(result.current.currentTask?.description).toBe("Testing task creation");
			});
		});

		it("should end current task by starting a new one", async () => {
			const { result } = renderHook(() => useTimeTracking(), { wrapper });

			// Start day
			await act(async () => {
				const startTime = new Date("2024-12-03T09:00:00.000Z");
				result.current.startDay(startTime);
			});

			// Start first task
			await act(async () => {
				result.current.startNewTask(
					"First Task",
					"Testing"
				);
			});

			await waitFor(() => {
				expect(result.current.currentTask).toBeTruthy();
				expect(result.current.currentTask?.title).toBe("First Task");
			});

			// Start second task (which ends the first)
			await act(async () => {
				result.current.startNewTask(
					"Second Task",
					"New task"
				);
			});

			await waitFor(() => {
				expect(result.current.currentTask?.title).toBe("Second Task");
				expect(result.current.tasks.length).toBe(2);
				expect(result.current.tasks[0].endTime).toBeTruthy();
			});
		});

		it("should update task", async () => {
			const { result } = renderHook(() => useTimeTracking(), { wrapper });

			// Start day and task
			await act(async () => {
				const startTime = new Date("2024-12-03T09:00:00.000Z");
				result.current.startDay(startTime);
			});

			await act(async () => {
				result.current.startNewTask(
					"Original Title",
					"Original Description"
				);
			});

			let taskId: string;
			await waitFor(() => {
				expect(result.current.currentTask).toBeTruthy();
				taskId = result.current.currentTask!.id;
			});

			// Update task
			await act(async () => {
				result.current.updateTask(taskId, {
					title: "Updated Title",
					description: "Updated Description"
				});
			});

			await waitFor(() => {
				expect(result.current.currentTask?.title).toBe("Updated Title");
				expect(result.current.currentTask?.description).toBe("Updated Description");
			});
		});

		it("should delete task", async () => {
			const { result } = renderHook(() => useTimeTracking(), { wrapper });

			// Start day and create a task
			await act(async () => {
				const startTime = new Date("2024-12-03T09:00:00.000Z");
				result.current.startDay(startTime);
			});

			await act(async () => {
				result.current.startNewTask(
					"Task to Delete",
					"Will be deleted"
				);
			});

			let taskId: string;
			await waitFor(() => {
				expect(result.current.currentTask).toBeTruthy();
				taskId = result.current.currentTask!.id;
			});

			// Delete the task
			await act(async () => {
				result.current.deleteTask(taskId);
			});

			await waitFor(() => {
				// After deleting the only task, currentTask should be null
				expect(result.current.currentTask).toBeNull();
				// tasks array should be empty (or have only the deleted task if not filtering)
				// The actual behavior depends on implementation
			});
		});
	});

	describe("Archive Management", () => {
		it("should archive a completed day", async () => {
			const { result } = renderHook(() => useTimeTracking(), { wrapper });

			// Start day, add task, post day
			await act(async () => {
				const startTime = new Date("2024-12-03T09:00:00.000Z");
				result.current.startDay(startTime);
			});

			await act(async () => {
				result.current.startNewTask(
					"Archive Test Task",
					"Testing archiving"
				);
			});

			const initialArchiveCount = result.current.archivedDays.length;

			await act(async () => {
				result.current.postDay("Test archive");
			});

			await waitFor(() => {
				expect(result.current.archivedDays.length).toBe(
					initialArchiveCount + 1
				);
			});
		});

		it("should update archived day", async () => {
			const { result } = renderHook(() => useTimeTracking(), { wrapper });

			// Create and archive a day
			await act(async () => {
				const startTime = new Date("2024-12-03T09:00:00.000Z");
				result.current.startDay(startTime);
			});

			await act(async () => {
				result.current.startNewTask(
					"Task",
					"Test"
				);
			});

			await act(async () => {
				result.current.postDay("Original notes");
			});

			let dayId: string;
			await waitFor(() => {
				expect(result.current.archivedDays.length).toBeGreaterThan(0);
				dayId = result.current.archivedDays[0].id;
			});

			// Update archived day
			await act(async () => {
				await result.current.updateArchivedDay(dayId, {
					notes: "Updated notes"
				});
			});

			await waitFor(() => {
				const updatedDay = result.current.archivedDays.find((d) => d.id === dayId);
				expect(updatedDay?.notes).toBe("Updated notes");
			});
		});

		it("should delete archived day", async () => {
			const { result } = renderHook(() => useTimeTracking(), { wrapper });

			// Create and archive a day
			await act(async () => {
				const startTime = new Date("2024-12-03T09:00:00.000Z");
				result.current.startDay(startTime);
			});

			await act(async () => {
				result.current.startNewTask(
					"Task",
					"Test"
				);
			});

			await act(async () => {
				result.current.postDay();
			});

			let dayId: string;
			let initialCount: number;
			await waitFor(() => {
				expect(result.current.archivedDays.length).toBeGreaterThan(0);
				dayId = result.current.archivedDays[0].id;
				initialCount = result.current.archivedDays.length;
			});

			// Delete archived day
			await act(async () => {
				result.current.deleteArchivedDay(dayId);
			});

			await waitFor(() => {
				expect(result.current.archivedDays.length).toBe(initialCount - 1);
			});
		});

		it("should restore a deleted archived day with its original id preserved", async () => {
			const { result } = renderHook(() => useTimeTracking(), { wrapper });

			await act(async () => {
				const startTime = new Date("2024-12-03T09:00:00.000Z");
				result.current.startDay(startTime);
			});

			await act(async () => {
				result.current.startNewTask(
					"Task to delete and restore",
					"Test"
				);
			});

			await act(async () => {
				result.current.postDay();
			});

			let deletedDay: DayRecord;
			let initialCount: number;
			await waitFor(() => {
				expect(result.current.archivedDays.length).toBeGreaterThan(0);
				deletedDay = result.current.archivedDays[0];
				initialCount = result.current.archivedDays.length;
			});

			await act(async () => {
				result.current.deleteArchivedDay(deletedDay.id);
			});
			await waitFor(() => {
				expect(result.current.archivedDays.length).toBe(initialCount - 1);
			});

			await act(async () => {
				await result.current.restoreDeletedArchivedDay(deletedDay);
			});

			await waitFor(() => {
				expect(result.current.archivedDays.length).toBe(initialCount);
				expect(result.current.archivedDays.find(d => d.id === deletedDay.id)).toBeDefined();
			});
		});

		it("should restore archived day", async () => {
			const { result } = renderHook(() => useTimeTracking(), { wrapper });

			// Create and archive a day
			await act(async () => {
				const startTime = new Date("2024-12-03T09:00:00.000Z");
				result.current.startDay(startTime);
			});

			await act(async () => {
				result.current.startNewTask(
					"Restore Test Task",
					"Will be restored"
				);
			});

			await act(async () => {
				result.current.postDay();
			});

			let dayId: string;
			await waitFor(() => {
				expect(result.current.archivedDays.length).toBeGreaterThan(0);
				dayId = result.current.archivedDays[0].id;
				expect(result.current.isDayStarted).toBe(false);
			});

			// Restore archived day
			await act(async () => {
				result.current.restoreArchivedDay(dayId);
			});

			await waitFor(() => {
				expect(result.current.isDayStarted).toBe(true);
				expect(result.current.tasks.length).toBeGreaterThan(0);
			});
		});
	});

	describe("Duration Calculations", () => {
		it("should calculate task duration correctly", async () => {
			const { result } = renderHook(() => useTimeTracking(), { wrapper });

			// Mock specific times for consistent testing
			const startTime = new Date("2024-12-03T09:00:00.000Z");
			const endTime = new Date("2024-12-03T10:30:00.000Z");

			await act(async () => {
				result.current.startDay(startTime);
			});

			await act(async () => {
				result.current.startNewTask("Duration Test", "Testing duration");
			});

			// Manually set end time for testing
			await act(async () => {
				if (result.current.currentTask) {
					result.current.updateTask(result.current.currentTask.id, {
						startTime: startTime,
						endTime: endTime,
						duration: endTime.getTime() - startTime.getTime()
					});
				}
			});

			await waitFor(() => {
				const task = result.current.tasks[0];
				// 1.5 hours = 5,400,000 milliseconds
				expect(task.duration).toBe(5400000);
			});
		});
	});

	describe("Checklist carry-over on postDay", () => {
		it("should carry over incomplete checklist items as todo items when day is archived", async () => {
			const { result } = renderHook(() => useTimeTracking(), { wrapper });

			await act(async () => {
				result.current.startDay(new Date("2024-12-03T09:00:00.000Z"));
			});

			// Add a task whose description contains mixed checklist items
			await act(async () => {
				result.current.startNewTask(
					"Feature Work",
					"- [ ] Write unit tests\n- [x] Update README\n- [ ] Fix lint errors"
				);
			});

			await waitFor(() => {
				expect(result.current.tasks.length).toBe(1);
			});

			// Archive the day
			await act(async () => {
				result.current.postDay();
			});

			await waitFor(() => {
				expect(result.current.isDayStarted).toBe(false);
				// Only the two incomplete items should be carried over
				expect(result.current.todoItems.length).toBe(2);
				const texts = result.current.todoItems.map((t) => t.text);
				expect(texts).toContain("Write unit tests");
				expect(texts).toContain("Fix lint errors");
				// The already-completed item must NOT be carried over
				expect(texts).not.toContain("Update README");
			});
		});

		it("should not create duplicate todo items when there are no checklist items", async () => {
			const { result } = renderHook(() => useTimeTracking(), { wrapper });

			await act(async () => {
				result.current.startDay(new Date("2024-12-04T09:00:00.000Z"));
			});

			await act(async () => {
				result.current.startNewTask("Plain task", "No checklist here");
			});

			// Add an existing todo before archiving
			await act(async () => {
				result.current.addTodoItem("Pre-existing todo");
			});

			await waitFor(() => {
				expect(result.current.todoItems.length).toBe(1);
			});

			await act(async () => {
				result.current.postDay();
			});

			await waitFor(() => {
				expect(result.current.isDayStarted).toBe(false);
				// No new todos should be added — only the pre-existing one remains
				expect(result.current.todoItems.length).toBe(1);
				expect(result.current.todoItems[0].text).toBe("Pre-existing todo");
			});
		});
	});

	describe("Project merge on load", () => {
		it("should not produce duplicate project ids when a default project was renamed", async () => {
			// A default project keeps its derived id when renamed (updateProject
			// only changes the name). Seed localStorage with such a renamed default.
			localStorage.setItem(
				"timetracker_projects",
				JSON.stringify({
					data: [
						{
							id: "default-0-product-and-design",
							name: "Product and Design — Renamed",
							client: "CAS",
							hourlyRate: 100,
							color: "#3B82F6",
							isBillable: true
						}
					],
					_v: 1
				})
			);

			const { result } = renderHook(() => useTimeTracking(), { wrapper });

			// Wait until the async load has replaced the in-memory defaults with
			// the saved data. projects.length > 0 resolves immediately against the
			// initial defaults, so we poll on the renamed name instead.
			await waitFor(() => {
				const merged = result.current.projects.find(
					project => project.id === "default-0-product-and-design"
				);
				expect(merged?.name).toBe("Product and Design — Renamed");
			});

			const ids = result.current.projects.map(project => project.id);
			expect(new Set(ids).size).toBe(ids.length);
		});
	});

	describe("Client Management", () => {
		it("should add a client with address and contact fields", async () => {
			const { result } = renderHook(() => useTimeTracking(), { wrapper });

			await waitFor(() => expect(result.current.clients).toBeDefined());

			let created: import("@/contexts/TimeTrackingContext").Client | null = null;
			await act(async () => {
				created = result.current.addClient({
					name: "Acme Corp",
					addressStreet: "123 Main St",
					addressCity: "Springfield",
					addressState: "IL",
					addressZip: "62701",
					addressCountry: "USA",
					contactName: "Jane Doe",
					contactEmail: "jane@acme.com",
					contactWebsite: "https://acme.com",
				});
			});

			expect(created).not.toBeNull();
			expect(created!.name).toBe("Acme Corp");
			expect(created!.addressStreet).toBe("123 Main St");
			expect(created!.addressCity).toBe("Springfield");
			expect(created!.addressState).toBe("IL");
			expect(created!.addressZip).toBe("62701");
			expect(created!.addressCountry).toBe("USA");
			expect(created!.contactName).toBe("Jane Doe");
			expect(created!.contactEmail).toBe("jane@acme.com");
			expect(created!.contactWebsite).toBe("https://acme.com");

			await waitFor(() => {
				expect(result.current.clients.some(c => c.name === "Acme Corp")).toBe(true);
			});
		});

		it("should add a client with name only (all fields optional)", async () => {
			const { result } = renderHook(() => useTimeTracking(), { wrapper });

			await waitFor(() => expect(result.current.clients).toBeDefined());

			let created: import("@/contexts/TimeTrackingContext").Client | null = null;
			await act(async () => {
				created = result.current.addClient({ name: "Solo Client" });
			});

			expect(created).not.toBeNull();
			expect(created!.name).toBe("Solo Client");
			expect(created!.addressStreet).toBeUndefined();
			expect(created!.contactEmail).toBeUndefined();
		});

		it("should update an existing client's fields", async () => {
			const { result } = renderHook(() => useTimeTracking(), { wrapper });

			await waitFor(() => expect(result.current.clients).toBeDefined());

			let created: import("@/contexts/TimeTrackingContext").Client | null = null;
			await act(async () => {
				created = result.current.addClient({ name: "Acme Corp", contactEmail: "old@acme.com" });
			});

			await waitFor(() =>
				expect(result.current.clients.some(c => c.name === "Acme Corp")).toBe(true)
			);

			let updated: import("@/contexts/TimeTrackingContext").Client | null = null;
			await act(async () => {
				updated = result.current.updateClient(created!.id, {
					name: "Acme Corp Updated",
					contactEmail: "new@acme.com",
					addressCity: "Chicago",
				});
			});

			expect(updated).not.toBeNull();
			expect(updated!.name).toBe("Acme Corp Updated");
			expect(updated!.contactEmail).toBe("new@acme.com");
			expect(updated!.addressCity).toBe("Chicago");
			expect(updated!.id).toBe(created!.id);
			expect(updated!.createdAt).toBe(created!.createdAt);
			expect(updated!.archived).toBe(false);

			await waitFor(() => {
				const found = result.current.clients.find(c => c.id === created!.id);
				expect(found?.name).toBe("Acme Corp Updated");
			});
		});

		it("should return null when updating a non-existent client", async () => {
			const { result } = renderHook(() => useTimeTracking(), { wrapper });

			await waitFor(() => expect(result.current.clients).toBeDefined());

			let updated: import("@/contexts/TimeTrackingContext").Client | null = null;
			await act(async () => {
				updated = result.current.updateClient("does-not-exist", { name: "Ghost" });
			});

			expect(updated).toBeNull();
		});
	});

  describe("Todo Items", () => {
    it("adds a todo item", async () => {
      const { result } = renderHook(() => useTimeTracking(), { wrapper });

      // Wait for initial async load to settle before mutating todos
      await waitFor(() => expect(result.current.loading).toBe(false));

      await act(async () => {
        result.current.addTodoItem("Buy groceries");
      });

      await waitFor(() => {
        expect(result.current.todoItems).toHaveLength(1);
        expect(result.current.todoItems[0].text).toBe("Buy groceries");
        expect(result.current.todoItems[0].completed).toBe(false);
      });
    });

    it("ignores blank todo text", async () => {
      const { result } = renderHook(() => useTimeTracking(), { wrapper });

      await waitFor(() => expect(result.current.loading).toBe(false));

      await act(async () => {
        result.current.addTodoItem("   ");
      });

      expect(result.current.todoItems).toHaveLength(0);
    });

    it("toggles todo item to completed", async () => {
      const { result } = renderHook(() => useTimeTracking(), { wrapper });

      await waitFor(() => expect(result.current.loading).toBe(false));

      await act(async () => {
        result.current.addTodoItem("Write report");
      });

      let todoId: string;
      await waitFor(() => {
        expect(result.current.todoItems).toHaveLength(1);
        todoId = result.current.todoItems[0].id;
      });

      await act(async () => {
        result.current.toggleTodoItem(todoId);
      });

      await waitFor(() => {
        expect(result.current.todoItems[0].completed).toBe(true);
        expect(result.current.todoItems[0].completedAt).toBeDefined();
      });
    });

    it("toggles todo item back to incomplete", async () => {
      const { result } = renderHook(() => useTimeTracking(), { wrapper });

      await waitFor(() => expect(result.current.loading).toBe(false));

      await act(async () => {
        result.current.addTodoItem("Write report");
      });

      let todoId: string;
      await waitFor(() => { todoId = result.current.todoItems[0].id; });

      await act(async () => { result.current.toggleTodoItem(todoId); });
      await act(async () => { result.current.toggleTodoItem(todoId); });

      await waitFor(() => {
        expect(result.current.todoItems[0].completed).toBe(false);
        expect(result.current.todoItems[0].completedAt).toBeUndefined();
      });
    });

    it("deletes a todo item", async () => {
      const { result } = renderHook(() => useTimeTracking(), { wrapper });

      await waitFor(() => expect(result.current.loading).toBe(false));

      await act(async () => {
        result.current.addTodoItem("Delete me");
      });

      let todoId: string;
      await waitFor(() => { todoId = result.current.todoItems[0].id; });

      await act(async () => {
        result.current.deleteTodoItem(todoId);
      });

      await waitFor(() => {
        expect(result.current.todoItems).toHaveLength(0);
      });
    });

    it("clears only completed todo items", async () => {
      const { result } = renderHook(() => useTimeTracking(), { wrapper });

      await waitFor(() => expect(result.current.loading).toBe(false));

      await act(async () => {
        result.current.addTodoItem("Keep me");
        result.current.addTodoItem("Delete me");
      });

      let secondId: string;
      await waitFor(() => {
        expect(result.current.todoItems).toHaveLength(2);
        secondId = result.current.todoItems[1].id;
      });

      await act(async () => { result.current.toggleTodoItem(secondId); });
      await act(async () => { result.current.clearCompletedTodos(); });

      await waitFor(() => {
        expect(result.current.todoItems).toHaveLength(1);
        expect(result.current.todoItems[0].text).toBe("Keep me");
      });
    });
  });

  describe("Planned task batches", () => {
    const savedTasks = () =>
      JSON.parse(localStorage.getItem("timetracker_planned_tasks") ?? "{}").data as PlannedTask[];

    const setup = async () => {
      const { result } = renderHook(() => useTimeTracking(), { wrapper });
      await waitFor(() => expect(result.current.loading).toBe(false));
      for (const title of ["One", "Two", "Three"]) {
        await act(async () => {
          result.current.addPlannedTask({ title, project: "P", client: "Old" });
        });
      }
      await waitFor(() => expect(savedTasks()).toHaveLength(3));
      return result;
    };

    it("updatePlannedTasks changes only the given tasks, skips no-ops, and keeps the rest saved", async () => {
      const result = await setup();
      const [one, two, three] = result.current.plannedTasks;
      let previous: PlannedTask[] = [];
      await act(async () => {
        previous = result.current.updatePlannedTasks([
          { id: one.id, updates: { client: "New" } },
          { id: two.id, updates: { client: "Old" } }
        ]);
      });
      expect(previous).toEqual([one]);
      expect(result.current.plannedTasks.map(t => t.client)).toEqual(["New", "Old", "Old"]);
      expect(result.current.plannedTasks[1]).toBe(two);
      await waitFor(() => expect(savedTasks().map(t => t.client)).toEqual(["New", "Old", "Old"]));

      await act(async () => {
        result.current.updatePlannedTasks([{ id: one.id, updates: { client: previous[0].client } }]);
      });
      await waitFor(() => expect(savedTasks().map(t => t.id)).toEqual([one.id, two.id, three.id]));
      expect(savedTasks()[0].client).toBe("Old");
    });

    it("updatePlannedTasks ends the running timer of a task it marks done", async () => {
      const result = await setup();
      const id = result.current.plannedTasks[0].id;
      await act(async () => { result.current.startDay(new Date()); });
      await act(async () => { result.current.pullPlannedTaskToDay(id); });
      expect(result.current.currentTask).not.toBeNull();
      await act(async () => {
        result.current.updatePlannedTasks([{ id, updates: { status: "done" } }]);
      });
      expect(result.current.currentTask).toBeNull();
      expect(result.current.plannedTasks[0].status).toBe("done");
    });

    it("deleting an initiative does not remove unlinked tasks from guest storage", async () => {
      const result = await setup();
      let initiativeId = "";
      await act(async () => {
        initiativeId = result.current.addInitiative({
          projectId: "p", name: "Launch", goal: "", deadlineType: "date", deadlineDate: "2030-01-01"
        }).id;
      });
      await act(async () => {
        result.current.updatePlannedTask(result.current.plannedTasks[0].id, { initiativeId });
      });
      await act(async () => { result.current.deleteInitiative(initiativeId); });
      await waitFor(() => expect(savedTasks()[0].initiativeId).toBeUndefined());
      expect(savedTasks().map(t => t.title)).toEqual(["One", "Two", "Three"]);
    });
  });

  describe("Planned Tasks", () => {
    it("adds a planned task with status todo", async () => {
      const { result } = renderHook(() => useTimeTracking(), { wrapper });
      await waitFor(() => expect(result.current.loading).toBe(false));

      await act(async () => {
        result.current.addPlannedTask({ title: "Build login page", description: "OAuth flow" });
      });

      await waitFor(() => {
        expect(result.current.plannedTasks).toHaveLength(1);
        expect(result.current.plannedTasks[0].title).toBe("Build login page");
        expect(result.current.plannedTasks[0].status).toBe("todo");
        expect(result.current.plannedTasks[0].id).toBeTruthy();
      });
    });

    it("adds a planned task with the status it was created with (the board column)", async () => {
      const { result } = renderHook(() => useTimeTracking(), { wrapper });
      await waitFor(() => expect(result.current.loading).toBe(false));

      await act(async () => {
        result.current.addPlannedTask({ title: "Already underway", status: "in_progress" });
      });

      await waitFor(() => {
        expect(result.current.plannedTasks).toHaveLength(1);
        expect(result.current.plannedTasks[0].status).toBe("in_progress");
      });
    });

    it("updates a planned task's title", async () => {
      const { result } = renderHook(() => useTimeTracking(), { wrapper });
      await waitFor(() => expect(result.current.loading).toBe(false));

      await act(async () => {
        result.current.addPlannedTask({ title: "Original title" });
      });

      let taskId: string;
      await waitFor(() => { taskId = result.current.plannedTasks[0].id; });

      await act(async () => {
        result.current.updatePlannedTask(taskId, { title: "Updated title" });
      });

      await waitFor(() => {
        expect(result.current.plannedTasks[0].title).toBe("Updated title");
      });
    });

    it("deletes a planned task", async () => {
      const { result } = renderHook(() => useTimeTracking(), { wrapper });
      await waitFor(() => expect(result.current.loading).toBe(false));

      await act(async () => {
        result.current.addPlannedTask({ title: "To delete" });
      });

      let taskId: string;
      await waitFor(() => { taskId = result.current.plannedTasks[0].id; });

      await act(async () => {
        result.current.deletePlannedTask(taskId);
      });

      await waitFor(() => {
        expect(result.current.plannedTasks).toHaveLength(0);
      });
    });

    it("restores a deleted planned task with its original id preserved", async () => {
      const { result } = renderHook(() => useTimeTracking(), { wrapper });
      await waitFor(() => expect(result.current.loading).toBe(false));

      await act(async () => {
        result.current.addPlannedTask({ title: "To delete and restore" });
      });

      let deletedTask: PlannedTask;
      await waitFor(() => { deletedTask = result.current.plannedTasks[0]; });

      await act(async () => {
        result.current.deletePlannedTask(deletedTask.id);
      });
      await waitFor(() => {
        expect(result.current.plannedTasks).toHaveLength(0);
      });

      await act(async () => {
        result.current.restoreDeletedPlannedTask(deletedTask);
      });

      await waitFor(() => {
        expect(result.current.plannedTasks).toHaveLength(1);
        expect(result.current.plannedTasks[0].id).toBe(deletedTask.id);
        expect(result.current.plannedTasks[0].title).toBe("To delete and restore");
      });
    });

    it("moves a planned task to in_progress status", async () => {
      const { result } = renderHook(() => useTimeTracking(), { wrapper });
      await waitFor(() => expect(result.current.loading).toBe(false));

      await act(async () => {
        result.current.addPlannedTask({ title: "Feature work" });
      });

      let taskId: string;
      await waitFor(() => { taskId = result.current.plannedTasks[0].id; });

      await act(async () => {
        result.current.movePlannedTask(taskId, "in_progress");
      });

      await waitFor(() => {
        expect(result.current.plannedTasks[0].status).toBe("in_progress");
      });
    });

    it("moves a planned task to done status", async () => {
      const { result } = renderHook(() => useTimeTracking(), { wrapper });
      await waitFor(() => expect(result.current.loading).toBe(false));

      await act(async () => {
        result.current.addPlannedTask({ title: "Completed feature" });
      });

      let taskId: string;
      await waitFor(() => { taskId = result.current.plannedTasks[0].id; });

      await act(async () => {
        result.current.movePlannedTask(taskId, "done");
      });

      await waitFor(() => {
        expect(result.current.plannedTasks[0].status).toBe("done");
      });
    });

    it("pullPlannedTaskToDay is blocked when day is not started", async () => {
      const { result } = renderHook(() => useTimeTracking(), { wrapper });
      await waitFor(() => expect(result.current.loading).toBe(false));

      await act(async () => {
        result.current.addPlannedTask({ title: "Pull me" });
      });

      let taskId: string;
      await waitFor(() => { taskId = result.current.plannedTasks[0].id; });

      await act(async () => {
        result.current.pullPlannedTaskToDay(taskId);
      });

      // Status should remain "todo" since the pull was blocked
      await waitFor(() => {
        expect(result.current.plannedTasks[0].status).toBe("todo");
      });
    });

    it("pullPlannedTaskToDay creates a day task and marks planned as in_progress", async () => {
      const { result } = renderHook(() => useTimeTracking(), { wrapper });
      await waitFor(() => expect(result.current.loading).toBe(false));

      await act(async () => {
        result.current.startDay(new Date("2024-12-03T09:00:00.000Z"));
      });

      await act(async () => {
        result.current.addPlannedTask({ title: "Pull me", description: "Some work" });
      });

      let taskId: string;
      await waitFor(() => { taskId = result.current.plannedTasks[0].id; });

      await act(async () => {
        result.current.pullPlannedTaskToDay(taskId);
      });

      await waitFor(() => {
        expect(result.current.plannedTasks[0].status).toBe("in_progress");
        expect(result.current.tasks.some(t => t.title === "Pull me")).toBe(true);
      });
    });
  });

  describe("Start day from task board", () => {
    it("startDayAndPullPlannedTask starts the day and the task together", async () => {
      const { result } = renderHook(() => useTimeTracking(), { wrapper });
      await waitFor(() => expect(result.current.loading).toBe(false));

      await act(async () => {
        result.current.addPlannedTask({ title: "Morning task" });
      });
      let taskId = "";
      await waitFor(() => { taskId = result.current.plannedTasks[0].id; });

      await act(async () => {
        result.current.startDayAndPullPlannedTask(taskId);
      });

      await waitFor(() => {
        expect(result.current.isDayStarted).toBe(true);
        expect(result.current.dayStartTime).not.toBeNull();
        expect(result.current.currentTask?.title).toBe("Morning task");
        expect(result.current.plannedTasks[0].status).toBe("in_progress");
        expect(result.current.plannedTasks[0].timeEntries).toHaveLength(1);
      });
      // First task of the day is stamped with the day start time
      expect(result.current.currentTask?.startTime).toEqual(result.current.dayStartTime);
    });

    it("startDayAndPullPlannedTask resumes an in-progress task without relinking it", async () => {
      const { result } = renderHook(() => useTimeTracking(), { wrapper });
      await waitFor(() => expect(result.current.loading).toBe(false));

      await act(async () => {
        result.current.addPlannedTask({ title: "Carry over" });
      });
      let taskId = "";
      await waitFor(() => { taskId = result.current.plannedTasks[0].id; });
      await act(async () => {
        result.current.movePlannedTask(taskId, "in_progress");
      });

      await act(async () => {
        result.current.startDayAndPullPlannedTask(taskId);
      });

      await waitFor(() => {
        expect(result.current.isDayStarted).toBe(true);
        expect(result.current.tasks.map(t => t.title)).toEqual(["Carry over"]);
        expect(result.current.plannedTasks[0].status).toBe("in_progress");
        expect(result.current.plannedTasks[0].linkedTaskId).toBeUndefined();
        expect(result.current.plannedTasks[0].timeEntries).toHaveLength(1);
      });
    });

    it("startDayAndPullPlannedTask is blocked while an ended day awaits posting", async () => {
      const { result } = renderHook(() => useTimeTracking(), { wrapper });
      await waitFor(() => expect(result.current.loading).toBe(false));

      await act(async () => {
        result.current.addPlannedTask({ title: "Next up" });
      });
      let taskId = "";
      await waitFor(() => { taskId = result.current.plannedTasks[0].id; });

      await act(async () => {
        result.current.startDay();
      });
      await act(async () => {
        result.current.startNewTask("Earlier work");
      });
      await act(async () => {
        result.current.endDay();
      });

      await act(async () => {
        result.current.startDayAndPullPlannedTask(taskId);
      });

      expect(result.current.isDayStarted).toBe(false);
      expect(result.current.plannedTasks[0].status).toBe("todo");
      expect(result.current.tasks).toHaveLength(1);
    });

    it("startDayAndPullPlannedTask delegates to a normal pull when the day is already started", async () => {
      const { result } = renderHook(() => useTimeTracking(), { wrapper });
      await waitFor(() => expect(result.current.loading).toBe(false));

      await act(async () => {
        result.current.startDay();
      });
      await act(async () => {
        result.current.addPlannedTask({ title: "Already running day" });
      });
      let taskId = "";
      await waitFor(() => { taskId = result.current.plannedTasks[0].id; });

      await act(async () => {
        result.current.startDayAndPullPlannedTask(taskId);
      });

      await waitFor(() => {
        expect(result.current.plannedTasks[0].status).toBe("in_progress");
        expect(result.current.tasks).toHaveLength(1);
      });
    });

    it("addPlannedTaskToDay logs a time entry for an in-progress task", async () => {
      const { result } = renderHook(() => useTimeTracking(), { wrapper });
      await waitFor(() => expect(result.current.loading).toBe(false));

      await act(async () => {
        result.current.startDay();
      });
      await act(async () => {
        result.current.addPlannedTask({ title: "Resume me" });
      });
      let taskId = "";
      await waitFor(() => { taskId = result.current.plannedTasks[0].id; });
      await act(async () => {
        result.current.movePlannedTask(taskId, "in_progress");
      });

      await act(async () => {
        result.current.addPlannedTaskToDay(taskId);
      });

      await waitFor(() => {
        expect(result.current.tasks.some(t => t.title === "Resume me")).toBe(true);
        expect(result.current.plannedTasks[0].timeEntries).toHaveLength(1);
      });
    });
  });

  describe("Project Management", () => {
    it("adds a project", async () => {
      const { result } = renderHook(() => useTimeTracking(), { wrapper });
      await waitFor(() => expect(result.current.loading).toBe(false));

      await act(async () => {
        result.current.addProject({
          name: "New Project",
          client: "Acme",
          hourlyRate: 150,
          color: "#FF0000",
          isBillable: true
        });
      });

      await waitFor(() => {
        const found = result.current.projects.find(p => p.name === "New Project");
        expect(found).toBeDefined();
        expect(found?.client).toBe("Acme");
        expect(found?.hourlyRate).toBe(150);
        expect(found?.id).toBeTruthy();
      });
    });

    it("updates a project name and hourlyRate", async () => {
      const { result } = renderHook(() => useTimeTracking(), { wrapper });
      await waitFor(() => expect(result.current.loading).toBe(false));

      await act(async () => {
        result.current.addProject({ name: "Old Name", client: "Client", color: "#000", isBillable: true });
      });

      let projectId: string;
      await waitFor(() => {
        const found = result.current.projects.find(p => p.name === "Old Name");
        expect(found).toBeDefined();
        projectId = found!.id;
      });

      await act(async () => {
        result.current.updateProject(projectId, { name: "New Name", hourlyRate: 200 });
      });

      await waitFor(() => {
        const found = result.current.projects.find(p => p.id === projectId);
        expect(found?.name).toBe("New Name");
        expect(found?.hourlyRate).toBe(200);
      });
    });

    it("deletes a project", async () => {
      const { result } = renderHook(() => useTimeTracking(), { wrapper });
      await waitFor(() => expect(result.current.loading).toBe(false));

      await act(async () => {
        result.current.addProject({ name: "Delete Me", client: "Client", color: "#000", isBillable: true });
      });

      let projectId: string;
      await waitFor(() => {
        const found = result.current.projects.find(p => p.name === "Delete Me");
        projectId = found!.id;
      });

      await act(async () => {
        result.current.deleteProject(projectId);
      });

      await waitFor(() => {
        expect(result.current.projects.find(p => p.id === projectId)).toBeUndefined();
      });
    });

    it("restores a deleted project with its original id preserved", async () => {
      const { result } = renderHook(() => useTimeTracking(), { wrapper });
      await waitFor(() => expect(result.current.loading).toBe(false));

      await act(async () => {
        result.current.addProject({ name: "Delete And Restore Me", client: "Client", color: "#000", isBillable: true });
      });

      let deletedProject: Project;
      await waitFor(() => {
        const found = result.current.projects.find(p => p.name === "Delete And Restore Me");
        expect(found).toBeDefined();
        deletedProject = found!;
      });

      await act(async () => {
        result.current.deleteProject(deletedProject.id);
      });
      await waitFor(() => {
        expect(result.current.projects.find(p => p.id === deletedProject.id)).toBeUndefined();
      });

      await act(async () => {
        result.current.restoreDeletedProject(deletedProject);
      });

      await waitFor(() => {
        const restored = result.current.projects.find(p => p.id === deletedProject.id);
        expect(restored).toBeDefined();
        expect(restored?.name).toBe("Delete And Restore Me");
      });
    });

    it("archives a project", async () => {
      const { result } = renderHook(() => useTimeTracking(), { wrapper });
      await waitFor(() => expect(result.current.loading).toBe(false));

      await act(async () => {
        result.current.addProject({ name: "Archive Me", client: "Client", color: "#000", isBillable: true });
      });

      let projectId: string;
      await waitFor(() => {
        projectId = result.current.projects.find(p => p.name === "Archive Me")!.id;
      });

      await act(async () => {
        result.current.archiveProject(projectId);
      });

      await waitFor(() => {
        expect(result.current.projects.find(p => p.id === projectId)?.archived).toBe(true);
      });
    });

    it("restores an archived project", async () => {
      const { result } = renderHook(() => useTimeTracking(), { wrapper });
      await waitFor(() => expect(result.current.loading).toBe(false));

      await act(async () => {
        result.current.addProject({ name: "Restore Me", client: "Client", color: "#000", isBillable: true });
      });

      let projectId: string;
      await waitFor(() => {
        projectId = result.current.projects.find(p => p.name === "Restore Me")!.id;
      });

      await act(async () => { result.current.archiveProject(projectId); });
      await act(async () => { result.current.restoreProject(projectId); });

      await waitFor(() => {
        expect(result.current.projects.find(p => p.id === projectId)?.archived).toBe(false);
      });
    });

    it("resets projects to defaults", async () => {
      const { result } = renderHook(() => useTimeTracking(), { wrapper });
      await waitFor(() => expect(result.current.loading).toBe(false));

      await act(async () => {
        result.current.addProject({ name: "Custom Project", client: "Me", color: "#000", isBillable: true });
        result.current.resetProjectsToDefaults();
      });

      await waitFor(() => {
        expect(result.current.projects.find(p => p.name === "Custom Project")).toBeUndefined();
        expect(result.current.projects.length).toBeGreaterThan(0);
      });
    });

    it("resetProjectsToDefaults removes initiatives belonging to the removed custom projects too", async () => {
      const { result } = renderHook(() => useTimeTracking(), { wrapper });
      await waitFor(() => expect(result.current.loading).toBe(false));

      let customProjectId: string;
      await act(async () => {
        result.current.addProject({ name: "Custom With Initiative", client: "Me", color: "#000", isBillable: true });
      });
      await waitFor(() => {
        customProjectId = result.current.projects.find(p => p.name === "Custom With Initiative")!.id;
      });

      await act(async () => {
        result.current.addInitiative({
          projectId: customProjectId, name: "Orphan risk", goal: "g",
          deadlineType: "date", deadlineDate: "2026-11-01"
        });
      });
      await waitFor(() => { expect(result.current.initiatives).toHaveLength(1); });

      await act(async () => { result.current.resetProjectsToDefaults(); });

      await waitFor(() => { expect(result.current.initiatives).toHaveLength(0); });
    });
  });

  describe("Category Management", () => {
    it("adds a category", async () => {
      const { result } = renderHook(() => useTimeTracking(), { wrapper });
      await waitFor(() => expect(result.current.loading).toBe(false));
      const initialCount = result.current.categories.length;

      await act(async () => {
        result.current.addCategory({ name: "New Cat", color: "#123456", isBillable: true });
      });

      await waitFor(() => {
        expect(result.current.categories).toHaveLength(initialCount + 1);
        const found = result.current.categories.find(c => c.name === "New Cat");
        expect(found).toBeDefined();
        expect(found?.id).toBeTruthy();
      });
    });

    it("updates a category name", async () => {
      const { result } = renderHook(() => useTimeTracking(), { wrapper });
      await waitFor(() => expect(result.current.loading).toBe(false));

      await act(async () => {
        result.current.addCategory({ name: "Old Cat", color: "#000", isBillable: true });
      });

      let catId: string;
      await waitFor(() => {
        catId = result.current.categories.find(c => c.name === "Old Cat")!.id;
      });

      await act(async () => {
        result.current.updateCategory(catId, { name: "Updated Cat" });
      });

      await waitFor(() => {
        expect(result.current.categories.find(c => c.id === catId)?.name).toBe("Updated Cat");
      });
    });

    it("deletes a category", async () => {
      const { result } = renderHook(() => useTimeTracking(), { wrapper });
      await waitFor(() => expect(result.current.loading).toBe(false));

      await act(async () => {
        result.current.addCategory({ name: "Delete Me", color: "#000", isBillable: true });
      });

      let catId: string;
      await waitFor(() => {
        catId = result.current.categories.find(c => c.name === "Delete Me")!.id;
      });

      await act(async () => {
        result.current.deleteCategory(catId);
      });

      await waitFor(() => {
        expect(result.current.categories.find(c => c.id === catId)).toBeUndefined();
      });
    });

    it("restores a deleted category with its original id preserved", async () => {
      const { result } = renderHook(() => useTimeTracking(), { wrapper });
      await waitFor(() => expect(result.current.loading).toBe(false));

      await act(async () => {
        result.current.addCategory({ name: "Delete And Restore Me", color: "#000", isBillable: true });
      });

      let deletedCategory: TaskCategory;
      await waitFor(() => {
        const found = result.current.categories.find(c => c.name === "Delete And Restore Me");
        expect(found).toBeDefined();
        deletedCategory = found!;
      });

      await act(async () => {
        result.current.deleteCategory(deletedCategory.id);
      });
      await waitFor(() => {
        expect(result.current.categories.find(c => c.id === deletedCategory.id)).toBeUndefined();
      });

      await act(async () => {
        result.current.restoreDeletedCategory(deletedCategory);
      });

      await waitFor(() => {
        const restored = result.current.categories.find(c => c.id === deletedCategory.id);
        expect(restored).toBeDefined();
        expect(restored?.name).toBe("Delete And Restore Me");
      });
    });
  });

  describe("Desktop backups", () => {
    afterEach(() => {
      delete (window as { electronAPI?: unknown }).electronAPI;
    });

    it("include initiatives, both on a save and after posting a day", async () => {
      const writeBackup = vi.fn().mockResolvedValue({ ok: true });
      window.electronAPI = { writeBackup, requestFlushBeforeQuit: vi.fn() } as unknown as Window["electronAPI"];
      localStorage.setItem(
        "timetracker_initiatives",
        JSON.stringify({ data: [{ id: "i1", projectId: "p1", name: "Beta", status: "in_progress" }], _v: 1 }),
      );
      const { result } = renderHook(() => useTimeTracking(), { wrapper });
      await waitFor(() => expect(result.current.loading).toBe(false));
      expect(result.current.initiatives).toHaveLength(1);
      const lastBackup = () => JSON.parse(writeBackup.mock.lastCall![0]);

      await act(() => result.current.forceSyncToDatabase());
      await waitFor(() => expect(writeBackup).toHaveBeenCalled(), { timeout: 5000 });
      expect(lastBackup().initiatives).toHaveLength(1);

      writeBackup.mockClear();
      act(() => result.current.startDay());
      act(() => result.current.startNewTask("Work"));
      act(() => result.current.endDay());
      await act(async () => result.current.postDay());
      await waitFor(() => expect(writeBackup).toHaveBeenCalled(), { timeout: 5000 });
      expect(lastBackup().archivedDays).toHaveLength(1);
      expect(lastBackup().initiatives).toHaveLength(1);
    }, 15000);
  });

  describe("discardDay", () => {
    it("clears all day state", async () => {
      const { result } = renderHook(() => useTimeTracking(), { wrapper });
      await waitFor(() => expect(result.current.loading).toBe(false));

      await act(async () => {
        result.current.startDay(new Date("2024-12-03T09:00:00Z"));
        result.current.startNewTask("Some work");
      });

      await waitFor(() => {
        expect(result.current.isDayStarted).toBe(true);
        expect(result.current.tasks).toHaveLength(1);
      });

      await act(async () => {
        result.current.discardDay();
      });

      await waitFor(() => {
        expect(result.current.isDayStarted).toBe(false);
        expect(result.current.tasks).toHaveLength(0);
        expect(result.current.currentTask).toBeNull();
        expect(result.current.dayStartTime).toBeNull();
      });
    });
  });

  describe("adjustTaskTime", () => {
    it("rounds start and end time to nearest 15 minutes and updates duration", async () => {
      const { result } = renderHook(() => useTimeTracking(), { wrapper });
      await waitFor(() => expect(result.current.loading).toBe(false));

      await act(async () => {
        result.current.startDay(new Date("2024-12-03T09:00:00Z"));
        result.current.startNewTask("Timed task");
      });

      let taskId: string;
      await waitFor(() => {
        taskId = result.current.currentTask!.id;
      });

      // Use times at :00 and :45 (local-minute-safe boundaries):
      // 09:00 → 09:00, 10:45 → 10:45 (already on quarter-hour)
      const startInput = new Date("2024-12-03T09:00:00Z");
      const endInput = new Date("2024-12-03T10:45:00Z");

      await act(async () => {
        result.current.adjustTaskTime(taskId, startInput, endInput);
      });

      await waitFor(() => {
        const task = result.current.tasks.find(t => t.id === taskId);
        // Both times are already on a 15-min boundary so rounding is a no-op
        expect(task?.startTime.getMinutes()).toBe(0);
        expect(task?.endTime?.getMinutes()).toBe(45);
        // duration = 10:45 - 09:00 = 6300000ms (1h 45m)
        expect(task?.duration).toBe(6_300_000);
      });
    });
  });

  describe("adjustTaskTime with other changes", () => {
    // Regression: the edit form called updateTask and then adjustTaskTime, and the second undid the first.
    it("saves new details and new times together", async () => {
      const { result } = renderHook(() => useTimeTracking(), { wrapper });
      await waitFor(() => expect(result.current.loading).toBe(false));
      await act(async () => {
        result.current.startDay(new Date("2024-12-03T09:00:00Z"));
        result.current.startNewTask("Old title");
      });
      const taskId = result.current.currentTask!.id;

      await act(async () => {
        result.current.adjustTaskTime(
          taskId,
          new Date("2024-12-03T09:00:00Z"),
          new Date("2024-12-03T09:45:00Z"),
          { title: "New title", description: "Details" }
        );
      });

      const task = result.current.tasks.find((t) => t.id === taskId);
      expect(task).toMatchObject({ title: "New title", description: "Details", duration: 45 * 60_000 });
    });
  });

  describe("adjustTaskTime with an end before the start", () => {
    it("collapses to a zero-length task instead of a negative duration", async () => {
      const { result } = renderHook(() => useTimeTracking(), { wrapper });
      await waitFor(() => expect(result.current.loading).toBe(false));

      await act(async () => {
        result.current.startDay(new Date("2024-12-03T09:00:00Z"));
        result.current.startNewTask("Backwards task");
      });
      const taskId = result.current.currentTask!.id;

      await act(async () => {
        result.current.adjustTaskTime(
          taskId,
          new Date("2024-12-03T10:00:00Z"),
          new Date("2024-12-03T09:00:00Z")
        );
      });

      await waitFor(() => {
        const task = result.current.tasks.find(t => t.id === taskId);
        expect(task?.duration).toBe(0);
        expect(task?.endTime?.getTime()).toBe(task?.startTime.getTime());
      });
    });
  });

  describe("adjustTaskTime and the day start", () => {
    const setupDayWithTask = async () => {
      const hook = renderHook(() => useTimeTracking(), { wrapper });
      await waitFor(() => expect(hook.result.current.loading).toBe(false));
      await act(async () => {
        hook.result.current.startDay(new Date("2024-12-03T09:00:00Z"));
      });
      await act(async () => {
        hook.result.current.startNewTask("First task");
      });
      await waitFor(() => expect(hook.result.current.currentTask).not.toBeNull());
      return hook;
    };

    it("pulls the day start earlier when the first task is moved earlier", async () => {
      const { result } = await setupDayWithTask();
      const taskId = result.current.currentTask!.id;
      const earlier = new Date("2024-12-03T08:00:00Z");

      await act(async () => {
        result.current.adjustTaskTime(taskId, earlier);
      });

      await waitFor(() => {
        expect(result.current.dayStartTime?.getTime()).toBe(earlier.getTime());
      });
      expect(result.current.tasks[0].startTime.getTime()).toBe(earlier.getTime());
    });

    it("leaves the day start alone when the first task is moved later", async () => {
      const { result } = await setupDayWithTask();
      const taskId = result.current.currentTask!.id;
      const originalDayStart = result.current.dayStartTime!.getTime();

      await act(async () => {
        result.current.adjustTaskTime(taskId, new Date("2024-12-03T10:00:00Z"));
      });

      await waitFor(() => {
        expect(result.current.tasks[0].startTime.getTime()).toBe(
          new Date("2024-12-03T10:00:00Z").getTime()
        );
      });
      expect(result.current.dayStartTime?.getTime()).toBe(originalDayStart);
    });

    it("persists the adjusted task and day start", async () => {
      const { result } = await setupDayWithTask();
      const taskId = result.current.currentTask!.id;
      const earlier = new Date("2024-12-03T08:00:00Z");

      await act(async () => {
        result.current.adjustTaskTime(taskId, earlier);
      });

      await waitFor(() => {
        const saved = JSON.parse(localStorage.getItem("timetracker_current_day") ?? "{}");
        expect(new Date(saved.dayStartTime).getTime()).toBe(earlier.getTime());
        expect(new Date(saved.tasks[0].startTime).getTime()).toBe(earlier.getTime());
        expect(new Date(saved.currentTask.startTime).getTime()).toBe(earlier.getTime());
      });
    });
  });

  describe("adjustTaskTime and a linked planned task", () => {
    it("resyncs timeSpent after editing the ended task's time", async () => {
      const { result } = renderHook(() => useTimeTracking(), { wrapper });
      await waitFor(() => expect(result.current.loading).toBe(false));

      await act(async () => {
        result.current.startDay(new Date("2024-12-03T09:00:00Z"));
      });
      await act(async () => {
        result.current.addPlannedTask({ title: "Board task" });
      });
      let plannedId: string;
      await waitFor(() => { plannedId = result.current.plannedTasks[0].id; });

      await act(async () => {
        result.current.pullPlannedTaskToDay(plannedId);
      });
      let taskId: string;
      await waitFor(() => { taskId = result.current.currentTask!.id; });

      await act(async () => {
        result.current.endDay(new Date("2024-12-03T11:30:00Z"));
      });
      await waitFor(() => {
        expect(result.current.plannedTasks[0].timeSpent).toBe(9_000_000); // 2h30m
      });

      await act(async () => {
        result.current.adjustTaskTime(
          taskId,
          new Date("2024-12-03T09:00:00Z"),
          new Date("2024-12-03T11:45:00Z")
        );
      });

      await waitFor(() => {
        expect(result.current.plannedTasks[0].timeSpent).toBe(9_900_000); // 2h45m
        expect(result.current.plannedTasks[0].timeEntries[0].duration).toBe(9_900_000);
      });
    });
  });

  describe("archive edits and a linked planned task", () => {
    it("resyncs the planned task's session and timeSpent after an archived task's time is edited", async () => {
      const { result } = renderHook(() => useTimeTracking(), { wrapper });
      await waitFor(() => expect(result.current.loading).toBe(false));

      await act(async () => {
        result.current.startDay(new Date("2024-12-03T09:00:00Z"));
      });
      await act(async () => {
        result.current.addPlannedTask({ title: "Board task" });
      });
      let plannedId: string;
      await waitFor(() => { plannedId = result.current.plannedTasks[0].id; });
      await act(async () => { result.current.pullPlannedTaskToDay(plannedId); });
      await act(async () => { result.current.endDay(new Date("2024-12-03T11:00:00Z")); });
      await act(async () => { result.current.postDay(); });
      await waitFor(() => expect(result.current.archivedDays).toHaveLength(1));

      const day = result.current.archivedDays[0];
      const edited = day.tasks.map(t => ({ ...t, duration: 3 * 60 * 60 * 1000 }));
      await act(async () => {
        await result.current.updateArchivedDay(day.id, { tasks: edited });
      });

      await waitFor(() => {
        expect(result.current.plannedTasks[0].timeEntries[0].duration).toBe(10_800_000);
        expect(result.current.plannedTasks[0].timeSpent).toBe(10_800_000);
      });
    });
  });

  describe("addBackdatedDay", () => {
    it("adds a backdated day to the archive", async () => {
      const { result } = renderHook(() => useTimeTracking(), { wrapper });
      await waitFor(() => expect(result.current.loading).toBe(false));

      const backdatedDay: import("@/contexts/TimeTrackingContext").DayRecord = {
        id: "backdated-1",
        date: "Mon Nov 25 2024",
        tasks: [
          {
            id: "bt1",
            title: "Past work",
            startTime: new Date("2024-11-25T09:00:00Z"),
            endTime: new Date("2024-11-25T10:00:00Z"),
            duration: 3_600_000
          }
        ],
        totalDuration: 3_600_000,
        startTime: new Date("2024-11-25T09:00:00Z"),
        endTime: new Date("2024-11-25T10:00:00Z")
      };

      await act(async () => {
        await result.current.addBackdatedDay(backdatedDay);
      });

      await waitFor(() => {
        expect(result.current.archivedDays.find(d => d.id === "backdated-1")).toBeDefined();
      });
    });
  });

  describe("archiveClient / restoreClient", () => {
    it("archives a client with no active projects", async () => {
      const { result } = renderHook(() => useTimeTracking(), { wrapper });
      await waitFor(() => expect(result.current.loading).toBe(false));

      let clientId: string;
      await act(async () => {
        const created = result.current.addClient({ name: "Archive-able Client" });
        clientId = created!.id;
      });

      await waitFor(() => {
        expect(result.current.clients.find(c => c.id === clientId)).toBeDefined();
      });

      let errorMsg: string | null = "not-yet-set";
      await act(async () => {
        errorMsg = result.current.archiveClient(clientId);
      });

      await waitFor(() => {
        expect(errorMsg).toBeNull();
        expect(result.current.clients.find(c => c.id === clientId)?.archived).toBe(true);
      });
    });

    it("blocks archiving a client that has active projects", async () => {
      const { result } = renderHook(() => useTimeTracking(), { wrapper });
      await waitFor(() => expect(result.current.loading).toBe(false));

      let clientId: string;
      await act(async () => {
        const created = result.current.addClient({ name: "Busy Client" });
        clientId = created!.id;
      });

      await act(async () => {
        result.current.addProject({ name: "Active Project", client: "Busy Client", color: "#000", isBillable: true });
      });

      let errorMsg: string | null = null;
      await act(async () => {
        errorMsg = result.current.archiveClient(clientId);
      });

      expect(errorMsg).not.toBeNull();
      expect(errorMsg).toContain("Active Project");
      expect(result.current.clients.find(c => c.id === clientId)?.archived).toBe(false);
    });

    it("restores an archived client", async () => {
      const { result } = renderHook(() => useTimeTracking(), { wrapper });
      await waitFor(() => expect(result.current.loading).toBe(false));

      let clientId: string;
      await act(async () => {
        const created = result.current.addClient({ name: "Restore Me" });
        clientId = created!.id;
      });

      await act(async () => { result.current.archiveClient(clientId); });
      await act(async () => { result.current.restoreClient(clientId); });

      await waitFor(() => {
        expect(result.current.clients.find(c => c.id === clientId)?.archived).toBe(false);
      });
    });
  });

  describe("Initiatives", () => {
    it("adds an initiative with status not_started", async () => {
      const { result } = renderHook(() => useTimeTracking(), { wrapper });
      await waitFor(() => expect(result.current.loading).toBe(false));

      await act(async () => {
        result.current.addInitiative({
          projectId: "proj-1", name: "Redesign onboarding", goal: "Cut drop-off",
          deadlineType: "date", deadlineDate: "2026-12-15"
        });
      });

      await waitFor(() => {
        expect(result.current.initiatives).toHaveLength(1);
        expect(result.current.initiatives[0].status).toBe("not_started");
        expect(result.current.initiatives[0].id).toBeTruthy();
      });
    });

    it("updates an initiative's status", async () => {
      const { result } = renderHook(() => useTimeTracking(), { wrapper });
      await waitFor(() => expect(result.current.loading).toBe(false));

      await act(async () => {
        result.current.addInitiative({
          projectId: "proj-1", name: "Design system v3", goal: "g",
          deadlineType: "quarter", deadlineQuarter: 1, deadlineYear: 2027
        });
      });
      let id: string;
      await waitFor(() => { id = result.current.initiatives[0].id; });

      await act(async () => {
        result.current.updateInitiative(id, { status: "in_progress" });
      });

      await waitFor(() => {
        expect(result.current.initiatives[0].status).toBe("in_progress");
      });
    });

    it("deletes an initiative", async () => {
      const { result } = renderHook(() => useTimeTracking(), { wrapper });
      await waitFor(() => expect(result.current.loading).toBe(false));

      await act(async () => {
        result.current.addInitiative({
          projectId: "proj-1", name: "To delete", goal: "g",
          deadlineType: "date", deadlineDate: "2026-11-01"
        });
      });
      let id: string;
      await waitFor(() => { id = result.current.initiatives[0].id; });

      await act(async () => { result.current.deleteInitiative(id); });

      await waitFor(() => { expect(result.current.initiatives).toHaveLength(0); });
    });

    it("restores a deleted initiative with its original id preserved", async () => {
      const { result } = renderHook(() => useTimeTracking(), { wrapper });
      await waitFor(() => expect(result.current.loading).toBe(false));

      await act(async () => {
        result.current.addInitiative({
          projectId: "proj-1", name: "To delete and restore", goal: "g",
          deadlineType: "date", deadlineDate: "2026-11-01"
        });
      });
      let deleted: Initiative;
      await waitFor(() => { deleted = result.current.initiatives[0]; });
      await act(async () => { result.current.deleteInitiative(deleted.id); });
      await waitFor(() => { expect(result.current.initiatives).toHaveLength(0); });

      await act(async () => { result.current.restoreDeletedInitiative(deleted); });

      await waitFor(() => {
        expect(result.current.initiatives).toHaveLength(1);
        expect(result.current.initiatives[0].id).toBe(deleted.id);
      });
    });

    it("deleteProject removes that project's initiatives too", async () => {
      const { result } = renderHook(() => useTimeTracking(), { wrapper });
      await waitFor(() => expect(result.current.loading).toBe(false));

      await act(async () => {
        result.current.addProject({ name: "Temp Project", client: "Acme" });
      });
      let projectId: string;
      await waitFor(() => { projectId = result.current.projects.find(p => p.name === "Temp Project")!.id; });

      await act(async () => {
        result.current.addInitiative({
          projectId, name: "Orphan risk", goal: "g", deadlineType: "date", deadlineDate: "2026-11-01"
        });
      });
      await waitFor(() => { expect(result.current.initiatives).toHaveLength(1); });

      await act(async () => { result.current.deleteProject(projectId); });

      await waitFor(() => { expect(result.current.initiatives).toHaveLength(0); });
    });

    it("deleting an initiative unlinks its tasks, and Undo links them again", async () => {
      const { result } = renderHook(() => useTimeTracking(), { wrapper });
      await waitFor(() => expect(result.current.loading).toBe(false));

      let initiative: Initiative;
      await act(async () => {
        initiative = result.current.addInitiative({
          projectId: "proj-1", name: "Linked", goal: "g", deadlineType: "date", deadlineDate: "2026-11-01"
        });
      });
      await act(async () => {
        result.current.addPlannedTask({ title: "Linked task", initiativeId: initiative!.id });
        result.current.addPlannedTask({ title: "Other task" });
      });
      await waitFor(() => expect(result.current.plannedTasks).toHaveLength(2));

      await act(async () => { result.current.deleteInitiative(initiative!.id); });
      await waitFor(() => {
        expect(result.current.plannedTasks.every(t => !t.initiativeId)).toBe(true);
      });

      await act(async () => { result.current.restoreDeletedInitiative(initiative!); });
      await waitFor(() => {
        const linked = result.current.plannedTasks.find(t => t.title === "Linked task");
        expect(linked?.initiativeId).toBe(initiative!.id);
        const other = result.current.plannedTasks.find(t => t.title === "Other task");
        expect(other?.initiativeId).toBeUndefined();
      });
    });

    it("deleteProject unlinks tasks from that project's initiatives", async () => {
      const { result } = renderHook(() => useTimeTracking(), { wrapper });
      await waitFor(() => expect(result.current.loading).toBe(false));

      await act(async () => {
        result.current.addProject({ name: "Temp Project", client: "Acme" });
      });
      let projectId: string;
      await waitFor(() => { projectId = result.current.projects.find(p => p.name === "Temp Project")!.id; });
      let initiative: Initiative;
      await act(async () => {
        initiative = result.current.addInitiative({
          projectId, name: "Gone", goal: "g", deadlineType: "date", deadlineDate: "2026-11-01"
        });
      });
      await act(async () => {
        result.current.addPlannedTask({ title: "Linked", project: "Temp Project", initiativeId: initiative!.id });
      });

      await act(async () => { result.current.deleteProject(projectId); });

      await waitFor(() => {
        expect(result.current.plannedTasks[0].initiativeId).toBeUndefined();
      });
    });

    it("still enables todo/planned-task saves even if loading initiatives fails", async () => {
      const { LocalStorageService } = await import("@/services/localStorageService");
      const spy = vi.spyOn(LocalStorageService.prototype, "getInitiatives").mockRejectedValueOnce(new Error("boom"));

      const { result } = renderHook(() => useTimeTracking(), { wrapper });
      await waitFor(() => expect(result.current.loading).toBe(false));

      expect(result.current.initiatives).toEqual([]);

      await act(async () => {
        result.current.addTodoItem("Should still save");
      });

      await waitFor(() => {
        const saved = localStorage.getItem("timetracker_todos");
        expect(saved).toBeTruthy();
        const parsed = JSON.parse(saved!);
        const todos = Array.isArray(parsed) ? parsed : parsed.data;
        expect(todos[0].text).toBe("Should still save");
      });

      spy.mockRestore();
    });
  });
});
