import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { PlannedTaskDialog } from "@/components/PlannedTaskDialog";
import type { Initiative, PlannedTask } from "@/contexts/TimeTrackingContext";

const addPlannedTask = vi.fn();
const updatePlannedTask = vi.fn();
const projects = [
  { id: "p1", name: "Website", client: "Acme" },
  { id: "p2", name: "App", client: "Acme" },
];
const initiative = (overrides: Partial<Initiative> & { id: string; name: string; projectId: string }): Initiative => ({
  goal: "",
  status: "in_progress",
  deadlineType: "date",
  deadlineDate: "2027-03-31",
  createdAt: "2026-12-01T00:00:00.000Z",
  updatedAt: "2026-12-01T00:00:00.000Z",
  ...overrides,
});
const initiatives: Initiative[] = [
  initiative({ id: "i1", name: "Launch site", projectId: "p1" }),
  initiative({ id: "i2", name: "Old launch", projectId: "p1", status: "done" }),
  initiative({ id: "i3", name: "App beta", projectId: "p2" }),
  initiative({ id: "i4", name: "Dropped idea", projectId: "p1", status: "cancelled" }),
];

vi.mock("@/hooks/useTimeTracking", () => ({
  useTimeTracking: () => ({ addPlannedTask, updatePlannedTask, projects, categories: [], initiatives }),
}));
// Native <select> (the phone path of ResponsiveSelect) so options are plain DOM.
vi.mock("@/hooks/use-mobile", () => ({ useIsMobile: () => true }));

const makeTask = (overrides: Partial<PlannedTask> = {}): PlannedTask => ({
  id: "t1",
  title: "Hero section",
  status: "todo",
  priority: 0,
  project: "Website",
  client: "Acme",
  createdAt: "2026-12-01T00:00:00.000Z",
  updatedAt: "2026-12-01T00:00:00.000Z",
  timeEntries: [],
  timeSpent: 0,
  ...overrides,
});

const optionLabels = (select: HTMLElement) =>
  Array.from((select as HTMLSelectElement).options).map((o) => o.textContent);

describe("PlannedTaskDialog initiative field", () => {
  beforeEach(() => vi.clearAllMocks());

  it("is disabled with a hint until a project is chosen", () => {
    render(<PlannedTaskDialog isOpen onClose={vi.fn()} />);
    const select = screen.getByLabelText("Initiative");
    expect(select).toBeDisabled();
    expect(select).toHaveAccessibleDescription(/choose a project/i);
  });

  it("offers only the chosen project's open initiatives and saves the link", async () => {
    const user = userEvent.setup();
    render(<PlannedTaskDialog isOpen onClose={vi.fn()} />);
    await user.type(screen.getByLabelText(/task title/i), "Hero section");
    await user.selectOptions(screen.getByLabelText(/^project$/i), "p1");

    const select = screen.getByLabelText("Initiative");
    expect(select).toBeEnabled();
    expect(optionLabels(select)).toEqual(["No initiative", "Launch site"]);

    await user.selectOptions(select, "i1");
    await user.click(screen.getByRole("button", { name: "Add Task" }));
    expect(addPlannedTask).toHaveBeenCalledWith(
      expect.objectContaining({ project: "Website", initiativeId: "i1" })
    );
  });

  it("starts preset to an initiative and its project", () => {
    render(<PlannedTaskDialog isOpen onClose={vi.fn()} defaultInitiativeId="i3" />);
    expect(screen.getByLabelText(/^project$/i)).toHaveValue("p2");
    expect(screen.getByLabelText("Initiative")).toHaveValue("i3");
  });

  it("clears the link, and says so, when the project changes", async () => {
    const user = userEvent.setup();
    render(<PlannedTaskDialog isOpen onClose={vi.fn()} task={makeTask({ initiativeId: "i1" })} />);
    expect(screen.getByLabelText("Initiative")).toHaveValue("i1");

    await user.selectOptions(screen.getByLabelText(/^project$/i), "p2");
    expect(screen.getByLabelText("Initiative")).toHaveValue("none");
    expect(screen.getByText(/"Launch site" belongs to another project/)).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Save Changes" }));
    expect(updatePlannedTask).toHaveBeenCalledWith("t1", expect.objectContaining({ initiativeId: undefined }));
  });

  it("keeps a done initiative visible when it is the current link, and enables Save only on change", async () => {
    const user = userEvent.setup();
    render(<PlannedTaskDialog isOpen onClose={vi.fn()} task={makeTask({ initiativeId: "i2" })} />);
    const select = screen.getByLabelText("Initiative");
    expect(optionLabels(select)).toEqual(["No initiative", "Launch site", "Old launch (Done)"]);
    expect(screen.getByRole("button", { name: "Save Changes" })).toBeDisabled();

    await user.selectOptions(select, "i1");
    expect(screen.getByRole("button", { name: "Save Changes" })).toBeEnabled();
  });

  it("reads a link to a deleted initiative as no initiative", () => {
    render(<PlannedTaskDialog isOpen onClose={vi.fn()} task={makeTask({ initiativeId: "gone" })} />);
    expect(screen.getByLabelText("Initiative")).toHaveValue("none");
  });

  it("leaves cancelled initiatives out unless the task is already linked to one", () => {
    const optionLabels = () =>
      Array.from(screen.getByLabelText("Initiative").querySelectorAll("option")).map((o) => o.textContent);
    const { unmount } = render(<PlannedTaskDialog isOpen onClose={vi.fn()} task={makeTask()} />);
    expect(optionLabels()).not.toContain("Dropped idea");
    unmount();
    render(<PlannedTaskDialog isOpen onClose={vi.fn()} task={makeTask({ initiativeId: "i4" })} />);
    expect(optionLabels()).toContain("Dropped idea (Cancelled)");
  });
});
