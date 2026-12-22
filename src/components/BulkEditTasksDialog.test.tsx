import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { BulkEditTasksDialog } from "@/components/BulkEditTasksDialog";
import type { PlannedTask, PlannedTaskChange } from "@/contexts/TimeTrackingContext";

const tasks = [
  { id: "a", title: "A", status: "todo", project: "Site", client: "Old Co", initiativeId: "i-site" },
  { id: "b", title: "B", status: "blocked", project: "App", client: "Old Co", initiativeId: "i-app" },
] as PlannedTask[];
const updatePlannedTasks = vi.fn((_: PlannedTaskChange[]) => tasks);
const toast = vi.fn();

vi.mock("@/hooks/use-toast", () => ({ toast: (args: unknown) => toast(args) }));
vi.mock("@/hooks/use-mobile", () => ({ useIsMobile: () => true }));
vi.mock("@/hooks/useTimeTracking", () => ({
  useTimeTracking: () => ({
    projects: [
      { id: "p-site", name: "Site", client: "Old Co", archived: true },
      { id: "p-app", name: "App", client: "New Co" },
    ],
    clients: [
      { id: "c1", name: "Old Co", archived: true },
      { id: "c2", name: "New Co", archived: false },
      { id: "c3", name: "Third Co", archived: false },
    ],
    categories: [{ id: "dev", name: "Development" }],
    initiatives: [
      { id: "i-site", projectId: "p-site", name: "Launch" },
      { id: "i-app", projectId: "p-app", name: "Beta" },
    ],
    updatePlannedTasks,
  }),
}));

const setup = () => {
  const onClose = vi.fn();
  const onApplied = vi.fn();
  render(<BulkEditTasksDialog tasks={tasks} isOpen onClose={onClose} onApplied={onApplied} />);
  return { user: userEvent.setup(), onClose, onApplied };
};
const optionLabels = (label: string) =>
  Array.from(screen.getByLabelText(label).querySelectorAll("option")).map((o) => o.textContent);

describe("BulkEditTasksDialog", () => {
  beforeEach(() => vi.clearAllMocks());

  it("offers only active clients and projects", () => {
    setup();
    expect(optionLabels("Client")).toEqual(["No change", "No client", "New Co", "Third Co"]);
    expect(optionLabels("Project")).toEqual(["No change", "No project", "App (New Co)"]);
  });

  it("asks for a change instead of saving nothing", async () => {
    const { user, onClose } = setup();
    await user.click(screen.getByRole("button", { name: "Update 2 tasks" }));
    expect(screen.getByRole("alert")).toHaveTextContent("Choose at least one field to change.");
    expect(updatePlannedTasks).not.toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();
  });

  it("changes the client only, and Undo restores only that field", async () => {
    const { user, onClose, onApplied } = setup();
    await user.selectOptions(screen.getByLabelText("Client"), "New Co");
    await user.click(screen.getByRole("button", { name: "Update 2 tasks" }));
    expect(updatePlannedTasks).toHaveBeenCalledWith([
      { id: "a", updates: { client: "New Co" } },
      { id: "b", updates: { client: "New Co" } },
    ]);
    expect(onApplied).toHaveBeenCalled();
    expect(onClose).toHaveBeenCalled();

    toast.mock.calls[0][0].action.props.onClick();
    expect(updatePlannedTasks).toHaveBeenLastCalledWith([
      { id: "a", updates: { client: "Old Co" } },
      { id: "b", updates: { client: "Old Co" } },
    ]);
  });

  it("brings the project's client along and unlinks initiatives of other projects", async () => {
    const { user } = setup();
    await user.selectOptions(screen.getByLabelText("Project"), "p-app");
    expect(optionLabels("Client")[0]).toBe("Same as project (New Co)");
    expect(screen.getByText(/1 task will be unlinked from an initiative/)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Update 2 tasks" }));
    expect(updatePlannedTasks).toHaveBeenCalledWith([
      { id: "a", updates: { project: "App", client: "New Co", initiativeId: undefined } },
      { id: "b", updates: { project: "App", client: "New Co" } },
    ]);
  });

  it("lets a picked client win over the project's", async () => {
    const { user } = setup();
    await user.selectOptions(screen.getByLabelText("Project"), "p-app");
    await user.selectOptions(screen.getByLabelText("Client"), "Third Co");
    await user.click(screen.getByRole("button", { name: "Update 2 tasks" }));
    expect(updatePlannedTasks.mock.calls[0][0][1].updates).toEqual({ project: "App", client: "Third Co" });
  });
});
