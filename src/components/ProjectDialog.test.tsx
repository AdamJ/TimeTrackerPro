import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ProjectDialog } from "@/components/ProjectDialog";
import { toast } from "@/hooks/use-toast";

const addProject = vi.fn((data: object) => ({ id: "new-project", ...data }));
const updateProject = vi.fn();
const addClient = vi.fn();
const persistClient = vi.fn(async () => true);
const forceSyncToDatabase = vi.fn(async () => true);
const projects = [{ id: "p1", name: "Website" }, { id: "p2", name: "Intranet", archived: true }];
const clients = [{ id: "cl1", name: "Acme", archived: false, createdAt: "2026-01-01T00:00:00.000Z" }];

vi.mock("@/hooks/useTimeTracking", () => ({
  useTimeTracking: () => ({
    projects, clients, addClient, persistClient, addProject, updateProject, forceSyncToDatabase,
  }),
}));
vi.mock("@/hooks/use-toast", () => ({ toast: vi.fn() }));

const auth = vi.hoisted(() => ({
  isAuthenticated: false,
  user: null as null | { id: string; user_metadata: Record<string, unknown> },
}));
vi.mock("@/hooks/useAuth", () => ({ useAuth: () => auth }));
const saveProjectReportContext = vi.hoisted(() => vi.fn(async () => ({ error: null })));
vi.mock("@/lib/reportProfile", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/reportProfile")>()),
  saveProjectReportContext,
}));
// phone layout: ResponsiveSelect renders a native <select>, which user-event can drive
vi.mock("@/hooks/use-mobile", () => ({ useIsMobile: () => true }));

const project = { id: "p1", name: "Website", client: "Acme", hourlyRate: 120, color: "#3B82F6", isBillable: true };

describe("ProjectDialog", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    auth.isAuthenticated = false;
    auth.user = null;
    addClient.mockImplementation((data: { name: string }) => ({ id: "new", ...data, archived: false, createdAt: "now" }));
  });

  it("is a named, described modal dialog with a real form", () => {
    render(<ProjectDialog open onOpenChange={vi.fn()} mode="add" />);
    const dialog = screen.getByRole("dialog", { name: "Add Project" });
    expect(dialog).toHaveAccessibleDescription(/track time against/i);
    expect(dialog.querySelector("form")).toHaveAttribute("novalidate");
    expect(screen.getByLabelText(/project name/i)).toBeRequired();
  });

  it("shows errors and focuses the first invalid field when submitted empty", async () => {
    const user = userEvent.setup();
    render(<ProjectDialog open onOpenChange={vi.fn()} mode="add" />);

    await user.click(screen.getByRole("button", { name: "Add Project" }));

    expect(await screen.findByText("Project name is required")).toBeInTheDocument();
    expect(screen.getByText("Client name is required")).toBeInTheDocument();
    await waitFor(() => expect(screen.getByLabelText(/project name/i)).toHaveFocus());
    expect(addProject).not.toHaveBeenCalled();
  });

  it("adds a project for an existing client and closes", async () => {
    const onOpenChange = vi.fn();
    const user = userEvent.setup();
    render(<ProjectDialog open onOpenChange={onOpenChange} mode="add" />);

    await user.type(screen.getByLabelText(/project name/i), "Mobile app");
    await user.selectOptions(screen.getByLabelText(/client name/i), "Acme");
    await user.type(screen.getByLabelText(/hourly rate/i), "95");
    await user.click(screen.getByRole("button", { name: "Add Project" }));

    await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false));
    expect(addProject).toHaveBeenCalledWith(
      expect.objectContaining({ name: "Mobile app", client: "Acme", hourlyRate: 95 }),
    );
    expect(forceSyncToDatabase).toHaveBeenCalled();
  });

  it("fills the form when editing and saves changes", async () => {
    const user = userEvent.setup();
    render(<ProjectDialog open onOpenChange={vi.fn()} mode="edit" project={project} />);

    expect(screen.getByRole("dialog", { name: "Edit Project" })).toBeInTheDocument();
    expect(screen.getByLabelText(/project name/i)).toHaveValue("Website");
    await user.click(screen.getByRole("button", { name: "Save Changes" }));

    await waitFor(() => expect(updateProject).toHaveBeenCalledWith("p1", expect.objectContaining({ name: "Website", hourlyRate: 120 })));
  });

  it("won't take a name another project already has, archived ones included", async () => {
    const user = userEvent.setup();
    render(<ProjectDialog open onOpenChange={vi.fn()} mode="edit" project={project} />);

    const name = screen.getByLabelText(/project name/i);
    await user.clear(name);
    await user.type(name, "intranet");
    await user.click(screen.getByRole("button", { name: "Save Changes" }));

    expect(await screen.findByText("Another project already has this name")).toBeInTheDocument();
    expect(name).toHaveFocus();
    expect(updateProject).not.toHaveBeenCalled();
  });

  it("says when the change didn't reach the account", async () => {
    forceSyncToDatabase.mockResolvedValueOnce(false);
    const user = userEvent.setup();
    render(<ProjectDialog open onOpenChange={vi.fn()} mode="edit" project={project} />);

    await user.click(screen.getByRole("button", { name: "Save Changes" }));

    await waitFor(() => expect(toast).toHaveBeenCalledWith(expect.objectContaining({ title: "Not everything was saved" })));
  });

  it("Enter in the new-client field adds the client instead of submitting the project form", async () => {
    const user = userEvent.setup();
    render(<ProjectDialog open onOpenChange={vi.fn()} mode="add" />);

    await user.selectOptions(screen.getByLabelText(/client name/i), "__add_new__");
    await user.type(screen.getByPlaceholderText("New client name"), "Globex{Enter}");

    await waitFor(() => expect(addClient).toHaveBeenCalledWith({ name: "Globex" }));
    expect(addProject).not.toHaveBeenCalled();
    expect(screen.getByRole("dialog", { name: "Add Project" })).toBeInTheDocument();
  });

  it("hides the report context when signed out", () => {
    render(<ProjectDialog open onOpenChange={vi.fn()} mode="add" />);
    expect(screen.queryByLabelText(/report context/i)).not.toBeInTheDocument();
  });

  it("shows help text for the selected report context and updates it on change", async () => {
    auth.isAuthenticated = true;
    auth.user = { id: "u1", user_metadata: {} };
    const user = userEvent.setup();
    render(<ProjectDialog open onOpenChange={vi.fn()} mode="add" />);

    expect(screen.getByText(/doesn't fit one industry/i)).toBeInTheDocument();
    await user.selectOptions(screen.getByLabelText(/report context/i), "design");
    expect(await screen.findByText(/Design and creative work/i)).toBeInTheDocument();
  });

  it("prefills the saved report context when signed in and saves a change to the account", async () => {
    auth.isAuthenticated = true;
    auth.user = { id: "u1", user_metadata: { report_project_contexts: { p1: "construction" } } };
    const onOpenChange = vi.fn();
    const user = userEvent.setup();
    render(<ProjectDialog open onOpenChange={onOpenChange} mode="edit" project={project} />);

    const select = screen.getByLabelText(/report context/i);
    expect(select).toHaveValue("construction");
    await user.selectOptions(select, "software");
    await user.click(screen.getByRole("button", { name: "Save Changes" }));

    await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false));
    expect(saveProjectReportContext).toHaveBeenCalledWith(auth.user, "p1", "software");
  });

  it("saves the report context against a newly added project's id", async () => {
    auth.isAuthenticated = true;
    auth.user = { id: "u1", user_metadata: {} };
    const user = userEvent.setup();
    render(<ProjectDialog open onOpenChange={vi.fn()} mode="add" />);

    await user.type(screen.getByLabelText(/project name/i), "Tower");
    await user.selectOptions(screen.getByLabelText(/client name/i), "Acme");
    await user.selectOptions(screen.getByLabelText(/report context/i), "construction");
    await user.click(screen.getByRole("button", { name: "Add Project" }));

    await waitFor(() =>
      expect(saveProjectReportContext).toHaveBeenCalledWith(auth.user, "new-project", "construction"),
    );
  });
});
