import { useState } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { TaskTrackingPanel } from "@/components/TaskTrackingPanel";

const updateTask = vi.fn();
const initial = [
  { id: "a", text: "Send invoice", completed: false, createdAt: "" },
  { id: "b", text: "Call Sam", completed: false, createdAt: "" },
  { id: "c", text: "Order labels", completed: true, createdAt: "" },
];
const tasks = [{ id: "t1", title: "Wireframes", description: "- [x] Desktop\n- [ ] Phone", startTime: new Date() }];

vi.mock("@/hooks/useTimeTracking", () => ({
  useTimeTracking: () => {
    const [todoItems, set] = useState(initial);
    return {
      todoItems,
      addTodoItem: (text: string) => set((t) => [...t, { id: text, text, completed: false, createdAt: "" }]),
      toggleTodoItem: (id: string) =>
        set((t) => t.map((item) => (item.id === id ? { ...item, completed: !item.completed } : item))),
      deleteTodoItem: (id: string) => set((t) => t.filter((item) => item.id !== id)),
      clearCompletedTodos: () => set((t) => t.filter((item) => !item.completed)),
      tasks,
      isDayStarted: true,
      updateTask,
    };
  },
}));

describe("TaskTrackingPanel", () => {
  beforeEach(() => vi.clearAllMocks());

  it("adds a to-do with Enter or the button, and stays in the field", async () => {
    render(<TaskTrackingPanel />);
    const field = screen.getByLabelText("New to-do");
    await userEvent.type(field, " Book review {Enter}");
    expect(within(screen.getByRole("region", { name: "To do" })).getByLabelText("Book review")).not.toBeChecked();
    expect(field).toHaveValue("");

    await userEvent.click(screen.getByRole("button", { name: "Add" }));
    expect(field).toHaveFocus();
    expect(screen.getAllByRole("listitem")).toHaveLength(6);
  });

  it("moves a checked to-do to Done and keeps focus on it", async () => {
    render(<TaskTrackingPanel />);
    await userEvent.click(screen.getByLabelText("Call Sam"));
    const done = screen.getByRole("region", { name: "Done, 2" });
    expect(within(done).getByLabelText("Call Sam")).toHaveFocus();
  });

  it("moves focus to the next to-do after a delete", async () => {
    render(<TaskTrackingPanel />);
    await userEvent.click(screen.getByRole("button", { name: "Delete Send invoice" }));
    expect(screen.queryByLabelText("Send invoice")).not.toBeInTheDocument();
    expect(screen.getByLabelText("Call Sam")).toHaveFocus();
  });

  it("clears what is done", async () => {
    render(<TaskTrackingPanel />);
    await userEvent.click(screen.getByRole("button", { name: "Clear done" }));
    expect(screen.queryByLabelText("Order labels")).not.toBeInTheDocument();
    expect(screen.getByRole("group", { name: "To-dos" })).toHaveFocus();
  });

  it("checks off a line in a task's description", async () => {
    render(<TaskTrackingPanel />);
    const list = screen.getByRole("region", { name: "Checklist in Wireframes" });
    await userEvent.click(within(list).getByLabelText("Phone"));
    expect(updateTask).toHaveBeenCalledWith("t1", { description: "- [x] Desktop\n- [x] Phone" });
  });
});
