import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, within, fireEvent } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ArchiveEditDialog } from "@/components/ArchiveEditDialog";
import { TooltipProvider } from "@/components/ui/tooltip";
import type { DayRecord } from "@/contexts/TimeTrackingContext";
import type { ComponentProps } from "react";

const renderDialog = (props: ComponentProps<typeof ArchiveEditDialog>) =>
  render(
    <TooltipProvider>
      <ArchiveEditDialog {...props} />
    </TooltipProvider>,
  );

const updateArchivedDay = vi.fn().mockResolvedValue(undefined);
const deleteArchivedDay = vi.fn();
const restoreArchivedDay = vi.fn();
const restoreDeletedArchivedDay = vi.fn();
const addTaskToArchivedDay = vi.fn().mockResolvedValue(undefined);

// Kept stable between renders, like the real context's state.
const { categories, projects } = vi.hoisted(() => ({
  categories: [{ id: "cat1", name: "Development", color: "#0f0", isBillable: true }],
  projects: [{ id: "proj1", name: "Project A", client: "Client X" }],
}));

vi.mock("@/hooks/useTimeTracking", () => ({
  useTimeTracking: () => ({
    updateArchivedDay,
    deleteArchivedDay,
    restoreArchivedDay,
    restoreDeletedArchivedDay,
    addTaskToArchivedDay,
    categories,
    projects,
    isDayStarted: false,
  }),
}));

const mockToast = vi.fn();
vi.mock("@/hooks/use-toast", () => ({
  useToast: () => ({ toast: mockToast }),
  toast: (...args: unknown[]) => mockToast(...args),
}));

const confirmDelete = vi.fn();
vi.mock("@/hooks/useUndoableDelete", () => ({
  useUndoableDelete: () => ({ confirmDelete }),
}));

// day.endTime and the last task's endTime are deliberately off-quarter-hour
// by different amounts, so the rounding-consistency fix is observable.
const buildDay = (): DayRecord => ({
  id: "day-1",
  date: "Mon Jun 15 2026",
  totalDuration: 5 * 60 * 60 * 1000,
  startTime: new Date(2026, 5, 15, 9, 0, 0),
  endTime: new Date(2026, 5, 15, 17, 44, 0),
  tasks: [
    {
      id: "t1",
      title: "Task One",
      startTime: new Date(2026, 5, 15, 9, 0, 0),
      endTime: new Date(2026, 5, 15, 12, 0, 0),
      duration: 3 * 60 * 60 * 1000,
      category: "cat1",
      project: "Project A",
      client: "Client X",
    },
    {
      id: "t2",
      title: "Task Two",
      startTime: new Date(2026, 5, 15, 13, 0, 0),
      endTime: new Date(2026, 5, 15, 17, 52, 0),
      duration: 2 * 60 * 60 * 1000,
      category: "cat1",
      project: "Project A",
      client: "Client X",
    },
  ],
});

describe("ArchiveEditDialog", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    updateArchivedDay.mockResolvedValue(undefined);
    addTaskToArchivedDay.mockResolvedValue(undefined);
  });

  it("rounds the last task's end time to match the day's rounded end time on open", () => {
    renderDialog({ day: buildDay(), isOpen: true, onClose: vi.fn() });

    // Both 17:44 (day) and 17:52 (last task) round to 17:45.
    const taskTwoRow = screen.getByText("Task Two").closest("tr")!;
    expect(within(taskTwoRow).getByText("5:45 PM")).toBeInTheDocument();
  });

  it("toggles the day-summary editor independently of task rows", async () => {
    const user = userEvent.setup();
    renderDialog({ day: buildDay(), isOpen: true, onClose: vi.fn() });

    expect(screen.queryByLabelText("Day start time")).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Edit day summary" }));
    expect(screen.getByLabelText("Day start time")).toBeInTheDocument();

    // Task rows are unaffected by the summary editor being open.
    expect(screen.queryByLabelText(/Task Title/)).not.toBeInTheDocument();
  });

  it("enables Save Changes and shows a pending-changes notice from a task edit alone", async () => {
    const user = userEvent.setup();
    renderDialog({ day: buildDay(), isOpen: true, onClose: vi.fn() });

    const saveButton = screen.getByRole("button", { name: /no changes/i });
    expect(saveButton).toBeDisabled();

    const taskTwoRow = screen.getByText("Task Two").closest("tr")!;
    await user.click(within(taskTwoRow).getByRole("button", { name: "Edit task" }));

    const titleInput = screen.getByLabelText(/Task Title/);
    await user.clear(titleInput);
    await user.type(titleInput, "Task Two Updated");
    await user.click(screen.getByRole("button", { name: "Save" }));

    expect(screen.getByText(/you have unsaved changes/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /save changes/i })).toBeEnabled();
  });

  it("persists a task-only edit via a single updateArchivedDay call", async () => {
    const user = userEvent.setup();
    renderDialog({ day: buildDay(), isOpen: true, onClose: vi.fn() });

    const taskTwoRow = screen.getByText("Task Two").closest("tr")!;
    await user.click(within(taskTwoRow).getByRole("button", { name: "Edit task" }));

    const titleInput = screen.getByLabelText(/Task Title/);
    await user.clear(titleInput);
    await user.type(titleInput, "Task Two Updated");
    await user.click(screen.getByRole("button", { name: "Save" }));

    await user.click(screen.getByRole("button", { name: /save changes/i }));

    expect(updateArchivedDay).toHaveBeenCalledTimes(1);
    const [dayId, payload] = updateArchivedDay.mock.calls[0];
    expect(dayId).toBe("day-1");
    expect(payload.tasks.find((t: { id: string }) => t.id === "t2").title).toBe(
      "Task Two Updated",
    );
  });

  it("restores the day when Restore is clicked", async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    renderDialog({ day: buildDay(), isOpen: true, onClose });

    await user.click(screen.getByRole("button", { name: "Restore this day" }));

    expect(restoreArchivedDay).toHaveBeenCalledWith("day-1");
    expect(onClose).toHaveBeenCalled();
  });

  it("deletes the day with undo support when Delete is confirmed", async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    renderDialog({ day: buildDay(), isOpen: true, onClose });

    await user.click(screen.getByRole("button", { name: "Delete this day" }));
    await user.click(screen.getByRole("button", { name: "Delete" }));

    expect(deleteArchivedDay).toHaveBeenCalledWith("day-1");
    expect(confirmDelete).toHaveBeenCalled();
    expect(onClose).toHaveBeenCalled();
  });

  it("re-stamps every task's date and keeps the rounded last-task time-of-day when the date changes", async () => {
    const user = userEvent.setup();
    renderDialog({ day: buildDay(), isOpen: true, onClose: vi.fn() });

    await user.click(screen.getByRole("button", { name: "Edit day summary" }));
    const dateInput = screen.getByLabelText("Date");
    await user.clear(dateInput);
    await user.type(dateInput, "2026-06-20");
    await user.tab();

    await user.click(screen.getByRole("button", { name: /save changes/i }));

    expect(updateArchivedDay).toHaveBeenCalledTimes(1);
    const [, payload] = updateArchivedDay.mock.calls[0];
    const lastTask = payload.tasks.find((t: { id: string }) => t.id === "t2");
    expect(lastTask.endTime.getDate()).toBe(20);
    // Time-of-day survives re-stamping: rounded from 17:52 to 17:45.
    expect(lastTask.endTime.getHours()).toBe(17);
    expect(lastTask.endTime.getMinutes()).toBe(45);
  });

  it("rejects a day end time before the start time and keeps the editor open with the error", async () => {
    const user = userEvent.setup();
    renderDialog({ day: buildDay(), isOpen: true, onClose: vi.fn() });

    await user.click(screen.getByRole("button", { name: "Edit day summary" }));
    fireEvent.change(screen.getByLabelText("Day end time"), {
      target: { value: "08:00" },
    });
    await user.click(screen.getByRole("button", { name: /save changes/i }));

    expect(
      await screen.findByText("End time must be after start time.")
    ).toBeInTheDocument();
    expect(updateArchivedDay).not.toHaveBeenCalled();
  });

  it("opens the day-summary editor to show the error when a collapsed day is invalid", async () => {
    const user = userEvent.setup();
    const day = buildDay();
    // Legacy bad data: the day ends before it starts.
    day.endTime = new Date(2026, 5, 15, 8, 0, 0);
    renderDialog({ day, isOpen: true, onClose: vi.fn() });

    // Stage an unrelated task edit so Save Changes is enabled.
    const taskTwoRow = screen.getByText("Task Two").closest("tr")!;
    await user.click(within(taskTwoRow).getByRole("button", { name: "Edit task" }));
    const titleInput = screen.getByLabelText(/Task Title/);
    await user.clear(titleInput);
    await user.type(titleInput, "Task Two Updated");
    await user.click(screen.getByRole("button", { name: "Save" }));

    expect(screen.queryByLabelText("Day end time")).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /save changes/i }));

    expect(await screen.findByLabelText("Day end time")).toBeInTheDocument();
    expect(
      screen.getByText("End time must be after start time.")
    ).toBeInTheDocument();
    expect(updateArchivedDay).not.toHaveBeenCalled();
  });

  it("disables Add Task and shows an error when the new task ends before it starts", async () => {
    const user = userEvent.setup();
    renderDialog({ day: buildDay(), isOpen: true, onClose: vi.fn() });

    await user.click(screen.getByRole("button", { name: "Add Task" }));
    await user.type(screen.getByLabelText(/Task Title/), "Late task");
    fireEvent.change(screen.getByLabelText("Task start time"), {
      target: { value: "14:00" },
    });
    fireEvent.change(screen.getByLabelText("Task end time"), {
      target: { value: "13:00" },
    });

    expect(screen.getByRole("alert")).toHaveTextContent(
      "End time must be after start time."
    );
    expect(screen.getByRole("button", { name: "Add Task" })).toBeDisabled();

    fireEvent.change(screen.getByLabelText("Task end time"), {
      target: { value: "15:00" },
    });
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Add Task" })).toBeEnabled();
  });

  describe("saving", () => {
    type User = ReturnType<typeof userEvent.setup>;

    const openTask = async (user: User, title: string) => {
      const row = screen.getByText(title).closest("tr")!;
      await user.click(within(row).getByRole("button", { name: "Edit task" }));
    };
    const retitle = async (user: User, title: string) => {
      const input = screen.getByLabelText(/Task Title/);
      await user.clear(input);
      if (title) await user.type(input, title);
    };
    const addTask = async (user: User, title: string) => {
      await user.click(screen.getByRole("button", { name: "Add Task" }));
      await user.type(screen.getByLabelText(/Task Title/), title);
      await user.click(screen.getByRole("button", { name: "Add Task" }));
    };
    const saveChanges = (user: User) =>
      user.click(screen.getByRole("button", { name: /save changes/i }));
    const savedTitles = (call = 0) =>
      updateArchivedDay.mock.calls[call][1].tasks.map((t: { title: string }) => t.title);

    it("says the day is saved and stops calling the changes unsaved", async () => {
      const user = userEvent.setup();
      renderDialog({ day: buildDay(), isOpen: true, onClose: vi.fn() });

      await user.click(screen.getByRole("button", { name: "Edit day summary" }));
      await user.type(screen.getByLabelText("Notes"), "Good day");
      await saveChanges(user);

      expect(await screen.findByText(/^Saved \d/)).toBeInTheDocument();
      expect(screen.queryByText(/you have unsaved changes/i)).not.toBeInTheDocument();
      expect(screen.getByRole("button", { name: /no changes/i })).toBeDisabled();
      expect(screen.getByText("Good day")).toBeInTheDocument();

      // Undoing later edits goes back to what was saved, not to the original.
      await openTask(user, "Task Two");
      await retitle(user, "Draft");
      expect(screen.queryByText(/^Saved \d/)).not.toBeInTheDocument();
      await user.click(screen.getAllByRole("button", { name: "Cancel" })[0]);
      expect(screen.getByText("Good day")).toBeInTheDocument();
    });

    it("keeps an added task when another edit is saved afterwards", async () => {
      const user = userEvent.setup();
      renderDialog({ day: buildDay(), isOpen: true, onClose: vi.fn() });

      await addTask(user, "Added later");
      expect(await screen.findByText("Added later")).toBeInTheDocument();
      expect(screen.queryByText(/you have unsaved changes/i)).not.toBeInTheDocument();

      await openTask(user, "Task One");
      await retitle(user, "Renamed");
      await saveChanges(user);

      expect(savedTitles()).toEqual(["Renamed", "Task Two", "Added later"]);
    });

    it("keeps unsaved edits when a task is added", async () => {
      const user = userEvent.setup();
      renderDialog({ day: buildDay(), isOpen: true, onClose: vi.fn() });

      await openTask(user, "Task One");
      await retitle(user, "Renamed");
      await user.click(screen.getByRole("button", { name: "Save" }));
      await addTask(user, "Added later");
      await screen.findByText("Added later");
      await saveChanges(user);

      expect(savedTitles()).toEqual(["Renamed", "Task Two", "Added later"]);
    });

    it("keeps the typed task and says so when adding it fails", async () => {
      const user = userEvent.setup();
      vi.spyOn(console, "error").mockImplementation(() => {});
      addTaskToArchivedDay.mockRejectedValueOnce(new Error("offline"));
      renderDialog({ day: buildDay(), isOpen: true, onClose: vi.fn() });

      await addTask(user, "Added later");

      expect(mockToast).toHaveBeenCalledWith(expect.objectContaining({ title: "Task not added" }));
      expect(screen.getByLabelText(/Task Title/)).toHaveValue("Added later");
    });

    it("keeps the edits when saving fails", async () => {
      const user = userEvent.setup();
      vi.spyOn(console, "error").mockImplementation(() => {});
      updateArchivedDay.mockRejectedValueOnce(new Error("offline"));
      renderDialog({ day: buildDay(), isOpen: true, onClose: vi.fn() });

      await openTask(user, "Task One");
      await retitle(user, "Renamed");
      await saveChanges(user);

      expect(mockToast).toHaveBeenCalledWith(expect.objectContaining({ title: "Save failed" }));
      expect(screen.queryByText(/^Saved \d/)).not.toBeInTheDocument();
      await saveChanges(user);
      expect(savedTitles(1)).toEqual(["Renamed", "Task Two"]);
    });

    it("keeps what was typed in one task when another is opened", async () => {
      const user = userEvent.setup();
      renderDialog({ day: buildDay(), isOpen: true, onClose: vi.fn() });

      await openTask(user, "Task One");
      await retitle(user, "Renamed");
      await openTask(user, "Task Two");
      await saveChanges(user);

      expect(savedTitles()).toEqual(["Renamed", "Task Two"]);
    });

    it("does not save while the open task has no title", async () => {
      const user = userEvent.setup();
      renderDialog({ day: buildDay(), isOpen: true, onClose: vi.fn() });

      await openTask(user, "Task One");
      await retitle(user, "");
      await saveChanges(user);

      expect(updateArchivedDay).not.toHaveBeenCalled();
      expect(mockToast).toHaveBeenCalledWith(expect.objectContaining({ title: "Not saved yet" }));
    });

    it("sends cleared notes as an empty string so they are cleared in storage", async () => {
      const user = userEvent.setup();
      renderDialog({ day: { ...buildDay(), notes: "Old" }, isOpen: true, onClose: vi.fn() });

      await user.click(screen.getByRole("button", { name: "Edit day summary" }));
      await user.clear(screen.getByLabelText("Notes"));
      await saveChanges(user);

      expect(updateArchivedDay.mock.calls[0][1].notes).toBe("");
    });

    it("asks before closing with unsaved changes, and not otherwise", async () => {
      const user = userEvent.setup();
      const onClose = vi.fn();
      renderDialog({ day: buildDay(), isOpen: true, onClose });

      await openTask(user, "Task One");
      await retitle(user, "Renamed");
      await user.click(screen.getByRole("button", { name: "Close" }));
      expect(onClose).not.toHaveBeenCalled();
      await user.click(screen.getByRole("button", { name: "Keep editing" }));
      expect(screen.getByLabelText(/Task Title/)).toHaveValue("Renamed");

      await user.click(screen.getByRole("button", { name: "Close" }));
      await user.click(screen.getByRole("button", { name: "Discard changes" }));
      expect(onClose).toHaveBeenCalledTimes(1);
      expect(updateArchivedDay).not.toHaveBeenCalled();
    });

    it("closes right away when nothing changed", async () => {
      const user = userEvent.setup();
      const onClose = vi.fn();
      renderDialog({ day: buildDay(), isOpen: true, onClose });

      await openTask(user, "Task One");
      await user.click(screen.getByRole("button", { name: "Close" }));
      expect(onClose).toHaveBeenCalledTimes(1);
    });
  });
});
