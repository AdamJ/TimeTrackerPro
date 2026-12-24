import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ComponentProps } from "react";
import { TodayCard } from "@/components/today/TodayCard";
import { TooltipProvider } from "@/components/ui/tooltip";
import type { Task } from "@/contexts/TimeTrackingContext";

let isMobile = false;

vi.mock("@/hooks/use-mobile", () => ({ useIsMobile: () => isMobile }));

vi.mock("@/hooks/useTimeTracking", () => ({
  useTimeTracking: () => ({
    categories: [{ id: "cat1", name: "Development", color: "#00ff00", isBillable: true }]
  })
}));

vi.mock("@/hooks/useLongPress", () => ({
  useLongPress: () => ({ onPointerDown: vi.fn() })
}));

// Minimal dialog mocks — just enough to show/hide in tests
vi.mock("@/components/TaskEditDialog", () => ({
  TaskEditDialog: ({ isOpen }: { isOpen: boolean }) =>
    isOpen ? <div data-testid="edit-dialog">Edit Dialog</div> : null
}));

vi.mock("@/components/DeleteConfirmationDialog", () => ({
  DeleteConfirmationDialog: ({
    isOpen,
    onConfirm,
    onClose
  }: {
    isOpen: boolean;
    onConfirm: () => void;
    onClose: () => void;
    taskTitle: string;
  }) =>
    isOpen ? (
      <div data-testid="delete-dialog">
        <button onClick={onConfirm}>Confirm Delete</button>
        <button onClick={onClose}>Cancel</button>
      </div>
    ) : null
}));

const now = new Date(2026, 11, 24, 11, 42);

const review: Task = {
  id: "task-1",
  title: "Review PR",
  description: "Check the authentication changes",
  startTime: new Date(2026, 11, 24, 8, 30),
  endTime: new Date(2026, 11, 24, 9, 45),
  duration: 75 * 60000,
  project: "Project A",
  client: "Client X",
  category: "cat1"
};
const call: Task = {
  id: "task-2",
  title: "Client call",
  startTime: new Date(2026, 11, 24, 9, 45),
  endTime: new Date(2026, 11, 24, 10, 15),
  duration: 30 * 60000
};
const prototype: Task = {
  id: "task-3",
  title: "Checkout prototype",
  startTime: new Date(2026, 11, 24, 10, 15)
};

const renderCard = (props: Partial<ComponentProps<typeof TodayCard>> = {}) =>
  render(
    <TooltipProvider>
      <TodayCard
        tasks={[review, call, prototype]}
        currentTask={prototype}
        now={now}
        onDelete={vi.fn()}
        {...props}
      />
    </TooltipProvider>
  );

const cover = () => screen.getByRole("region", { name: "Current task" });

describe("TodayCard", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    isMobile = false;
  });

  it("puts the running task on the cover, with its time and start", () => {
    renderCard();
    expect(within(cover()).getByRole("heading", { name: "Checkout prototype" })).toBeInTheDocument();
    expect(within(cover()).getByText("1h 27m")).toBeInTheDocument();
    expect(within(cover()).getByText("Since 10:15 AM")).toBeInTheDocument();
  });

  it("logs the other tasks below, newest first, without the running one", () => {
    renderCard();
    const log = screen.getByRole("list", { name: "Earlier today" });
    expect(within(log).getAllByRole("heading").map((h) => h.textContent)).toEqual(["Client call", "Review PR"]);
    expect(within(log).getByText("30m")).toBeInTheDocument();
    expect(within(log).getByText("1h 15m")).toBeInTheDocument();
  });

  it("moves an older task to the cover when it was resumed", () => {
    const { endTime: _end, duration: _duration, ...resumed } = review;
    renderCard({ tasks: [resumed, call], currentTask: resumed });
    expect(within(cover()).getByRole("heading", { name: "Review PR" })).toBeInTheDocument();
    expect(within(cover()).getByText("3h 12m")).toBeInTheDocument();
    expect(within(screen.getByRole("list")).getAllByRole("listitem")).toHaveLength(1);
  });

  it("shows only the log when no task is running", () => {
    renderCard({ tasks: [review, call], currentTask: null });
    expect(screen.queryByRole("region", { name: "Current task" })).not.toBeInTheDocument();
    expect(screen.getAllByRole("listitem")).toHaveLength(2);
  });

  it("renders nothing without tasks", () => {
    renderCard({ tasks: [], currentTask: null });
    expect(screen.queryByRole("list")).not.toBeInTheDocument();
  });

  it("shows the project, client, category, and description", () => {
    renderCard({ tasks: [review], currentTask: null });
    expect(screen.getByText("Project A")).toBeInTheDocument();
    expect(screen.getByText("Client X")).toBeInTheDocument();
    expect(screen.getByText("Development")).toBeInTheDocument();
    expect(screen.getByText(/Check the authentication changes/)).toBeInTheDocument();
  });

  it("hides the map from screen readers", () => {
    const { container } = renderCard();
    const maps = container.querySelectorAll("[data-slot=trail-map]");
    expect(maps).toHaveLength(2);
    maps.forEach((map) => {
      expect(map).toHaveAttribute("aria-hidden", "true");
      expect(map.querySelectorAll("[data-slot=trail-stop]").length).toBeGreaterThan(0);
    });
  });

  it("opens the edit dialog when Edit is clicked", async () => {
    const user = userEvent.setup();
    renderCard();
    await user.click(screen.getByRole("button", { name: "Edit task: Review PR" }));
    expect(screen.getByTestId("edit-dialog")).toBeInTheDocument();
  });

  it("asks before deleting, then deletes that task", async () => {
    const onDelete = vi.fn();
    const user = userEvent.setup();
    renderCard({ onDelete });

    await user.click(screen.getByRole("button", { name: "Delete task: Checkout prototype" }));
    expect(onDelete).not.toHaveBeenCalled();
    await user.click(screen.getByRole("button", { name: /confirm delete/i }));

    expect(onDelete).toHaveBeenCalledWith("task-3");
  });

  it("offers the same actions on right-click", async () => {
    const user = userEvent.setup();
    renderCard();
    await user.pointer({ keys: "[MouseRight]", target: screen.getByRole("heading", { name: "Client call" }) });
    await user.click(await screen.findByRole("menuitem", { name: "Edit Task" }));
    expect(screen.getByTestId("edit-dialog")).toBeInTheDocument();
  });

  it("puts the actions in one More menu on phones", async () => {
    isMobile = true;
    const user = userEvent.setup();
    renderCard();
    expect(screen.queryByRole("button", { name: /^(edit|delete) task/i })).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "More actions for Client call" }));
    expect(await screen.findByRole("menuitem", { name: "Edit Task" })).toBeInTheDocument();
    await user.click(screen.getByRole("menuitem", { name: "Delete Task" }));
    expect(screen.getByTestId("delete-dialog")).toBeInTheDocument();
  });
});
