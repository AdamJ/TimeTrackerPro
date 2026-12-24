import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ArchiveEditor } from "@/components/archive/ArchiveEditor";
import type { DayRecord } from "@/contexts/TimeTrackingContext";

const updateArchivedDay = vi.fn();
// Kept stable between renders, like the real context's state.
const { categories, projects } = vi.hoisted(() => ({
  categories: [{ id: "cat1", name: "Development", color: "#0f0", isBillable: true }],
  projects: [{ id: "proj1", name: "Project A", client: "Client X" }],
}));
vi.mock("@/hooks/useTimeTracking", () => ({
  useTimeTracking: () => ({ updateArchivedDay, categories, projects }),
}));
const isMobile = vi.hoisted(() => ({ value: false }));
vi.mock("@/hooks/use-mobile", () => ({ useIsMobile: () => isMobile.value }));

const at = (hours: number) => new Date(2026, 5, 15, hours);
const day: DayRecord = {
  id: "day-1",
  date: "Mon Jun 15 2026",
  totalDuration: 7 * 3_600_000,
  startTime: at(9),
  endTime: at(17),
  notes: "Old",
  tasks: [
    { id: "t1", title: "Task One", startTime: at(9), endTime: at(12), duration: 3 * 3_600_000, category: "cat1", project: "Project A", client: "Client X" },
    { id: "t2", title: "Task Two", startTime: at(13), endTime: at(17), duration: 4 * 3_600_000 },
  ],
};

const setup = (taskId?: string) => {
  const onClose = vi.fn();
  const onSaved = vi.fn();
  render(<ArchiveEditor day={day} taskId={taskId} onClose={onClose} onSaved={onSaved} />);
  return { user: userEvent.setup(), onClose, onSaved };
};
const task = (name: string) => within(screen.getByRole("group", { name }));
const status = () => screen.getByRole("status").textContent;
const press = (name: string | RegExp) => screen.getByRole("button", { name });
const savedTitles = (call = 0) =>
  updateArchivedDay.mock.calls[call][1].tasks.map((t: { title: string }) => t.title);

describe("ArchiveEditor", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    updateArchivedDay.mockResolvedValue(undefined);
    isMobile.value = false;
  });

  it("shows every field at once and closes right away when nothing changed", async () => {
    const { user, onClose } = setup();
    expect(screen.getByRole("dialog", { name: /^Edit Mon, Jun 15/ })).toBeInTheDocument();
    expect(screen.getByLabelText("Day ended")).toHaveValue("17:00");
    expect(task("Task One").getByLabelText("Title")).toHaveValue("Task One");
    expect(task("Task Two").getByLabelText("End")).toHaveValue("17:00");
    expect(status()).toBe("No changes yet");
    await user.click(screen.getAllByRole("button", { name: "Close" })[0]);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("starts on the task it was opened from", async () => {
    setup("t2");
    await waitFor(() => expect(screen.getByDisplayValue("Task Two")).toHaveFocus());
  });

  it("saves edits, an added task, a removed one, and the day in one call", async () => {
    const { user, onSaved } = setup();
    await user.type(task("Task One").getByLabelText("Title"), "!");
    await user.click(press("Remove Task Two"));
    expect(screen.getByText(/Removed when you save/)).toBeInTheDocument();
    expect(press("Put back Task Two")).toHaveFocus();
    await user.click(press("Add task"));
    await user.type(task("New task").getByLabelText("Title"), "Three");
    await user.clear(screen.getByLabelText("Notes"));
    expect(status()).toBe("4 changes not saved yet");
    expect(updateArchivedDay).not.toHaveBeenCalled();

    await user.click(press("Save day"));
    expect(updateArchivedDay).toHaveBeenCalledTimes(1);
    expect(updateArchivedDay.mock.calls[0][0]).toBe("day-1");
    expect(savedTitles()).toEqual(["Task One!", "Three"]);
    expect(updateArchivedDay.mock.calls[0][1].notes).toBe("");
    expect(onSaved).toHaveBeenCalledWith(expect.objectContaining({ id: "day-1", notes: "" }));
  });

  it("says what a changed time was and updates the duration", () => {
    setup();
    fireEvent.change(task("Task One").getByLabelText("End"), { target: { value: "12:30" } });
    expect(task("Task One").getByText("End time changed from 12:00 PM")).toBeInTheDocument();
    expect(task("Task One").getByText("3h 30m")).toBeInTheDocument();
  });

  it("puts a removed task back", async () => {
    const { user } = setup();
    await user.click(press("Remove Task Two"));
    await user.click(press("Put back Task Two"));
    expect(task("Task Two").getByLabelText("Title")).toHaveValue("Task Two");
    expect(status()).toBe("No changes yet");
  });

  it("keeps a missing title from being saved, and goes to it", async () => {
    const { user } = setup();
    await user.click(press("Add task"));
    expect(screen.queryByText("Enter a title.")).not.toBeInTheDocument();
    await user.click(press("Save day"));
    expect(updateArchivedDay).not.toHaveBeenCalled();
    expect(status()).toBe("Not saved. Fix the marked fields.");
    const title = task("New task").getByLabelText("Title");
    expect(title).toHaveFocus();
    expect(title).toHaveAccessibleDescription("Enter a title.");
  });

  it("rejects an end before its start, for the day and for a task", async () => {
    const { user } = setup();
    fireEvent.change(screen.getByLabelText("Day ended"), { target: { value: "08:00" } });
    fireEvent.change(task("Task One").getByLabelText("End"), { target: { value: "08:00" } });
    expect(screen.getAllByText("End time must be after start time.")).toHaveLength(2);
    await user.click(press("Save day"));
    expect(updateArchivedDay).not.toHaveBeenCalled();
    expect(screen.getByLabelText("Day ended")).toHaveFocus();
  });

  it("keeps the changes when saving fails, and tries again", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    updateArchivedDay.mockRejectedValueOnce(new Error("offline"));
    const { user, onSaved } = setup();
    await user.type(task("Task One").getByLabelText("Title"), "!");
    await user.click(press("Save day"));
    expect(status()).toBe("Not saved. Check your connection.");
    expect(onSaved).not.toHaveBeenCalled();
    expect(press("Try again")).toHaveFocus();
    await user.click(press("Try again"));
    expect(savedTitles(1)).toEqual(["Task One!", "Task Two"]);
    expect(onSaved).toHaveBeenCalledTimes(1);
  });

  it("can't be edited, saved twice, or closed while it saves", async () => {
    let finish = () => {};
    updateArchivedDay.mockReturnValue(new Promise<void>((resolve) => (finish = resolve)));
    const { user, onClose, onSaved } = setup();
    await user.type(task("Task One").getByLabelText("Title"), "!");
    await user.click(press("Save day"));
    expect(status()).toBe("Saving 1 change");
    expect(screen.getByLabelText("Notes")).toBeDisabled();
    await user.click(press("Save day"));
    await user.keyboard("{Escape}");
    expect(updateArchivedDay).toHaveBeenCalledTimes(1);
    expect(onClose).not.toHaveBeenCalled();
    finish();
    await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1));
  });

  it("discards every change, and can undo that", async () => {
    const { user } = setup();
    await user.type(screen.getByLabelText("Notes"), " and new");
    await user.click(press("Discard"));
    expect(screen.getByLabelText("Notes")).toHaveValue("Old");
    expect(status()).toBe("Changes discarded");
    await user.click(press("Undo"));
    expect(screen.getByLabelText("Notes")).toHaveValue("Old and new");
    expect(status()).toBe("1 change not saved yet");
  });

  it("asks before closing with changes: keep editing or discard", async () => {
    const { user, onClose } = setup();
    await user.type(screen.getByLabelText("Notes"), "!");
    await user.keyboard("{Escape}");
    const prompt = screen.getByRole("alertdialog", { name: /^Save your changes to Mon, Jun 15/ });
    expect(onClose).not.toHaveBeenCalled();
    await user.click(within(prompt).getByRole("button", { name: "Keep editing" }));
    expect(screen.getByLabelText("Notes")).toHaveValue("Old!");

    await user.keyboard("{Escape}");
    await user.click(within(screen.getByRole("alertdialog")).getByRole("button", { name: "Discard" }));
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(updateArchivedDay).not.toHaveBeenCalled();
  });

  it("can save from the prompt", async () => {
    const { user, onSaved } = setup();
    await user.type(screen.getByLabelText("Notes"), "!");
    await user.keyboard("{Escape}");
    await user.click(within(screen.getByRole("alertdialog")).getByRole("button", { name: "Save day" }));
    await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1));
  });

  it("edits a description in place", async () => {
    const { user } = setup();
    await user.click(task("Task One").getByRole("button", { name: "Add description" }));
    const field = task("Task One").getByLabelText("Description");
    expect(field).toHaveFocus();
    await user.type(field, "Details");
    await user.click(press("Save day"));
    expect(updateArchivedDay.mock.calls[0][1].tasks[0].description).toBe("Details");
  });

  describe("on phones", () => {
    beforeEach(() => {
      isMobile.value = true;
      Element.prototype.scrollIntoView = vi.fn();
    });

    it("folds tasks to a line, opens the one it came from, and keeps edits when folded", async () => {
      const { user } = setup("t1");
      const one = screen.getByRole("button", { name: /^Task One/ });
      expect(one).toHaveAttribute("aria-expanded", "true");
      await waitFor(() => expect(one).toHaveFocus());
      await user.type(screen.getByLabelText("Title"), "!");
      await user.click(press(/^Task Two/));
      expect(screen.getByLabelText("Title")).toHaveValue("Task Two");
      expect(press(/^Task One!.*Edited/)).toHaveAttribute("aria-expanded", "false");
      await user.click(press("Save day"));
      expect(savedTitles()).toEqual(["Task One!", "Task Two"]);
    });

    it("opens the folded part that has an error", async () => {
      const { user } = setup();
      await user.click(press(/^Date, hours, and notes/));
      fireEvent.change(screen.getByLabelText("Day ended"), { target: { value: "08:00" } });
      await user.click(press(/^Date, hours, and notes/));
      expect(screen.queryByLabelText("Day ended")).not.toBeInTheDocument();
      await user.click(press("Save day"));
      expect(screen.getByLabelText("Day ended")).toHaveFocus();
    });
  });
});
