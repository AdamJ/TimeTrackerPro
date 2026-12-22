import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { KanbanColumn } from "@/components/KanbanColumn";
import type { PlannedTaskStatus } from "@/contexts/TimeTrackingContext";

vi.mock("@/components/PlannedTaskCard", () => ({
  PlannedTaskCard: ({ task }: { task: { title: string } }) => <p>{task.title}</p>,
}));
vi.mock("@/components/PlannedTaskDialog", () => ({
  PlannedTaskDialog: ({ isOpen, defaultStatus }: { isOpen: boolean; defaultStatus: PlannedTaskStatus }) =>
    isOpen ? <div data-testid="new-task-dialog">{defaultStatus}</div> : null,
}));

const COLUMNS: [PlannedTaskStatus, string][] = [
  ["todo", "To Do"],
  ["in_progress", "In Progress"],
  ["blocked", "Blocked"],
  ["done", "Done"],
];

describe("KanbanColumn", () => {
  it.each(COLUMNS)("adds a task with status %s from the %s column", (status, title) => {
    render(
      <KanbanColumn status={status} title={title} tasks={[]} isDayStarted={false} isDayStale={false} />,
    );
    fireEvent.click(screen.getByRole("button", { name: `Add task to ${title}` }));
    expect(screen.getByTestId("new-task-dialog")).toHaveTextContent(status);
  });
  it("offers to show hidden tasks only when some are hidden", () => {
    const onShowAll = vi.fn();
    const { rerender } = render(
      <KanbanColumn status="done" title="Done" tasks={[]} isDayStarted={false} isDayStale={false} />,
    );
    expect(screen.queryByRole("button", { name: /hidden/ })).not.toBeInTheDocument();
    rerender(
      <KanbanColumn
        status="done"
        title="Done"
        tasks={[]}
        isDayStarted={false}
        isDayStale={false}
        hiddenCount={3}
        onShowAll={onShowAll}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Show 3 hidden tasks" }));
    expect(onShowAll).toHaveBeenCalledTimes(1);
  });

  it("shows cards in labelled sections when grouped", () => {
    const t = (id: string) => ({ id, title: id }) as never;
    render(
      <KanbanColumn
        status="todo"
        title="To Do"
        tasks={[t("A"), t("B")]}
        isDayStarted={false}
        isDayStale={false}
        groups={[
          { key: "i1", label: "Launch", tasks: [t("A")] },
          { key: "none", label: "No initiative", tasks: [t("B")] },
        ]}
      />,
    );
    const launch = screen.getByRole("region", { name: "To Do: Launch" });
    expect(launch).toHaveTextContent("A");
    expect(launch).not.toHaveTextContent("B");
    expect(screen.getByRole("heading", { name: /No initiative/ })).toBeInTheDocument();
    expect(screen.getByRole("region", { name: "To Do: No initiative" })).toHaveTextContent("B");
  });
});
