import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { TaskEditDialog } from "@/components/TaskEditDialog";
import type { Task } from "@/contexts/TimeTrackingContext";

const updateTask = vi.fn();
const adjustTaskTime = vi.fn();
const projects = [{ id: "p1", name: "Website", client: "Acme" }];
const categories = [{ id: "c1", name: "Design", color: "#000" }];

vi.mock("@/hooks/useTimeTracking", () => ({
  useTimeTracking: () => ({ updateTask, adjustTaskTime, projects, categories }),
}));
vi.mock("@/hooks/use-mobile", () => ({ useIsMobile: () => false }));

const at = (hours: number, minutes = 0) => new Date(2024, 11, 3, hours, minutes);
const task: Task = {
  id: "t1",
  title: "Wireframes",
  description: "Three **layouts**",
  startTime: at(8, 32),
  endTime: at(9, 44),
  duration: 72 * 60_000,
  project: "Deleted project",
  client: "Someone",
};
const onClose = vi.fn();
const open = (changes: Partial<Task> = {}) =>
  render(<TaskEditDialog task={{ ...task, ...changes }} isOpen onClose={onClose} />);
const save = () => fireEvent.click(screen.getByRole("button", { name: "Save task" }));
const setTime = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });

describe("TaskEditDialog", () => {
  beforeEach(() => vi.clearAllMocks());

  it("is one form with the task's details and times", () => {
    open();
    expect(screen.getByRole("dialog", { name: "Edit task" })).toBeInTheDocument();
    expect(screen.queryByRole("tab")).not.toBeInTheDocument();
    expect(screen.getByLabelText(/task title/i)).toHaveValue("Wireframes");
    expect(screen.getByLabelText("Start")).toHaveValue("08:30");
    expect(screen.getByLabelText("End")).toHaveValue("09:45");
    expect(screen.getByText("1h 12m")).toBeInTheDocument();
  });

  it("saves only what changed, so a deleted project stays on the task", async () => {
    open();
    await userEvent.type(screen.getByLabelText(/task title/i), " v2{Enter}");
    expect(updateTask).toHaveBeenCalledWith("t1", { title: "Wireframes v2" });
    expect(adjustTaskTime).not.toHaveBeenCalled();
    expect(onClose).toHaveBeenCalledOnce();
  });

  it("saves nothing when nothing changed", () => {
    open();
    save();
    expect(updateTask).not.toHaveBeenCalled();
    expect(adjustTaskTime).not.toHaveBeenCalled();
    expect(onClose).toHaveBeenCalledOnce();
  });

  it("saves new details and times in one call", async () => {
    open();
    await userEvent.type(screen.getByLabelText(/task title/i), " v2");
    setTime("End", "10:30");
    expect(screen.getByText("2h")).toBeInTheDocument();
    save();
    expect(adjustTaskTime).toHaveBeenCalledWith("t1", at(8, 30), at(10, 30), { title: "Wireframes v2" });
    expect(updateTask).not.toHaveBeenCalled();
  });

  it("keeps the form open when the end is before the start", () => {
    open();
    setTime("End", "08:00");
    expect(screen.getByRole("alert")).toHaveTextContent("End time must be after start time.");
    save();
    expect(screen.getByLabelText("End")).toHaveFocus();
    expect(adjustTaskTime).not.toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();
  });

  it("requires a title", async () => {
    open();
    await userEvent.clear(screen.getByLabelText(/task title/i));
    save();
    expect(screen.getByLabelText(/task title/i)).toHaveAccessibleDescription(/title is required/i);
    expect(updateTask).not.toHaveBeenCalled();
  });

  it("changes only the start of a running task", () => {
    open({ startTime: at(9), endTime: undefined, duration: undefined });
    expect(screen.getByText("Still running")).toBeInTheDocument();
    expect(screen.queryByLabelText("End")).not.toBeInTheDocument();
    setTime("Start", "08:45");
    save();
    expect(adjustTaskTime).toHaveBeenCalledWith("t1", at(8, 45), undefined, {});
  });

  it("keeps work past midnight on the next date", () => {
    open({ startTime: at(23), endTime: at(24, 30), duration: 90 * 60_000 });
    setTime("End", "01:00");
    save();
    expect(adjustTaskTime).toHaveBeenCalledWith("t1", at(23), at(25), {});
  });

  it("previews the description, and goes back to writing", async () => {
    open();
    await userEvent.click(screen.getByRole("button", { name: "Preview description" }));
    expect(screen.queryByLabelText("Description")).not.toBeInTheDocument();
    expect(screen.getByText("layouts").tagName).toBe("STRONG");
    await userEvent.click(screen.getByRole("button", { name: "Edit description" }));
    expect(screen.getByLabelText("Description")).toHaveValue("Three **layouts**");
  });
});
