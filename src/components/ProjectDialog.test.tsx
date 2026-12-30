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
const clients = [
  { id: "cl1", name: "Acme", archived: false, createdAt: "2026-01-01T00:00:00.000Z" },
  { id: "cl2", name: "Initech", archived: true, createdAt: "2026-01-01T00:00:00.000Z" },
];

const loadFullArchive = vi.fn(async (): Promise<unknown[] | null> => []);

vi.mock("@/hooks/useTimeTracking", () => ({
  useTimeTracking: () => ({
    projects, clients, addClient, persistClient, addProject, updateProject, forceSyncToDatabase, loadFullArchive,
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
    const dialog = screen.getByRole("dialog", { name: "New project" });
    expect(dialog).toHaveAccessibleDescription(/hourly rate from their project/i);
    expect(dialog.querySelector("form")).toHaveAttribute("novalidate");
    expect(screen.getByLabelText(/project name/i)).toBeRequired();
  });

  it("shows errors and focuses the first invalid field when submitted empty", async () => {
    const user = userEvent.setup();
    render(<ProjectDialog open onOpenChange={vi.fn()} mode="add" />);

    await user.click(screen.getByRole("button", { name: "Add project" }));

    expect(await screen.findByText("Give the project a name")).toBeInTheDocument();
    expect(screen.getByText("Choose a client")).toBeInTheDocument();
    await waitFor(() => expect(screen.getByLabelText(/project name/i)).toHaveFocus());
    expect(addProject).not.toHaveBeenCalled();
  });

  it("adds a project for an existing client and closes", async () => {
    const onOpenChange = vi.fn();
    const user = userEvent.setup();
    render(<ProjectDialog open onOpenChange={onOpenChange} mode="add" />);

    await user.type(screen.getByLabelText(/project name/i), "Mobile app");
    await user.selectOptions(screen.getByLabelText("Client"), "Acme");
    await user.type(screen.getByLabelText(/hourly rate/i), "95");
    await user.click(screen.getByRole("button", { name: "Add project" }));

    await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false));
    expect(addProject).toHaveBeenCalledWith(
      expect.objectContaining({ name: "Mobile app", client: "Acme", hourlyRate: 95 }),
    );
    expect(forceSyncToDatabase).toHaveBeenCalled();
  });

  it("fills the form when editing and saves changes", async () => {
    const user = userEvent.setup();
    render(<ProjectDialog open onOpenChange={vi.fn()} mode="edit" project={project} />);

    expect(screen.getByRole("dialog", { name: "Edit project" })).toBeInTheDocument();
    expect(screen.getByLabelText(/project name/i)).toHaveValue("Website");
    await user.click(screen.getByRole("button", { name: "Save project" }));

    await waitFor(() => expect(updateProject).toHaveBeenCalledWith("p1", expect.objectContaining({ name: "Website", hourlyRate: 120 })));
  });

  it("loads the older days before a new name, and changes nothing when it can't", async () => {
    const user = userEvent.setup();
    render(<ProjectDialog open onOpenChange={vi.fn()} mode="edit" project={project} />);
    await user.clear(screen.getByLabelText(/project name/i));
    await user.type(screen.getByLabelText(/project name/i), "New site");
    loadFullArchive.mockResolvedValueOnce(null);
    await user.click(screen.getByRole("button", { name: "Save project" }));
    await waitFor(() => expect(loadFullArchive).toHaveBeenCalledOnce());
    expect(updateProject).not.toHaveBeenCalled();

    await user.click(await screen.findByRole("button", { name: "Save project" }));
    await waitFor(() => expect(updateProject).toHaveBeenCalledWith("p1", expect.objectContaining({ name: "New site" })));
  });

  it("won't take a name another project already has, archived ones included", async () => {
    const user = userEvent.setup();
    render(<ProjectDialog open onOpenChange={vi.fn()} mode="edit" project={project} />);

    const name = screen.getByLabelText(/project name/i);
    await user.clear(name);
    await user.type(name, "intranet");
    await user.click(screen.getByRole("button", { name: "Save project" }));

    expect(await screen.findByText("Another project already has this name")).toBeInTheDocument();
    expect(name).toHaveFocus();
    expect(updateProject).not.toHaveBeenCalled();
  });

  it("says when the change didn't reach the account", async () => {
    forceSyncToDatabase.mockResolvedValueOnce(false);
    const user = userEvent.setup();
    render(<ProjectDialog open onOpenChange={vi.fn()} mode="edit" project={project} />);

    await user.click(screen.getByRole("button", { name: "Save project" }));

    await waitFor(() => expect(toast).toHaveBeenCalledWith(expect.objectContaining({ title: "Not everything was saved" })));
  });

  const typeNewClient = async (user: ReturnType<typeof userEvent.setup>, name: string) => {
    await user.selectOptions(screen.getByLabelText("Client"), "New client…");
    const field = await screen.findByLabelText("New client");
    await waitFor(() => expect(field).toHaveFocus());
    await user.type(field, name);
  };

  it("adds a typed client only when the project is saved", async () => {
    const user = userEvent.setup();
    render(<ProjectDialog open onOpenChange={vi.fn()} mode="add" />);
    await user.type(screen.getByLabelText(/project name/i), "Shop");
    await typeNewClient(user, "Globex");
    expect(addClient).not.toHaveBeenCalled();

    await user.keyboard("{Enter}");

    await waitFor(() => expect(addProject).toHaveBeenCalledWith(expect.objectContaining({ client: "Globex" })));
    expect(addClient).toHaveBeenCalledExactlyOnceWith({ name: "Globex" });
    expect(persistClient).toHaveBeenCalledOnce();
  });

  it("goes back to the list and adds nothing", async () => {
    const user = userEvent.setup();
    render(<ProjectDialog open onOpenChange={vi.fn()} mode="edit" project={project} />);
    await typeNewClient(user, "Globex");
    await user.click(screen.getByRole("button", { name: "Choose from the list" }));
    await waitFor(() => expect(screen.getByLabelText("Client")).toHaveFocus());
    expect(screen.getByLabelText("Client")).toHaveValue("Acme");
    await user.click(screen.getByRole("button", { name: "Save project" }));

    await waitFor(() => expect(updateProject).toHaveBeenCalledWith("p1", expect.objectContaining({ client: "Acme" })));
    expect(addClient).not.toHaveBeenCalled();
  });

  it("uses the client in the list when its name is typed, and refuses an archived one", async () => {
    const user = userEvent.setup();
    render(<ProjectDialog open onOpenChange={vi.fn()} mode="edit" project={project} />);
    await typeNewClient(user, "initech");
    await user.click(screen.getByRole("button", { name: "Save project" }));
    expect(await screen.findByText(/this client is archived/i)).toBeInTheDocument();
    expect(updateProject).not.toHaveBeenCalled();

    await user.clear(screen.getByLabelText("New client"));
    await user.type(screen.getByLabelText("New client"), "acme{Enter}");
    await waitFor(() => expect(updateProject).toHaveBeenCalledWith("p1", expect.objectContaining({ client: "Acme" })));
    expect(addClient).not.toHaveBeenCalled();
  });

  it("focuses the client when only that is missing", async () => {
    const user = userEvent.setup();
    render(<ProjectDialog open onOpenChange={vi.fn()} mode="add" />);
    await user.type(screen.getByLabelText(/project name/i), "Shop{Enter}");
    expect(await screen.findByText("Choose a client")).toBeInTheDocument();
    expect(screen.getByLabelText("Client")).toHaveFocus();
  });

  it("hides the rate when the project isn't billable, and keeps it", async () => {
    const user = userEvent.setup();
    render(<ProjectDialog open onOpenChange={vi.fn()} mode="edit" project={project} />);
    expect(screen.getByLabelText("Hourly rate")).toHaveValue("120.00");
    await user.click(screen.getByRole("radio", { name: "Not billable" }));
    expect(screen.queryByLabelText("Hourly rate")).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Save project" }));

    await waitFor(() =>
      expect(updateProject).toHaveBeenCalledWith("p1", expect.objectContaining({ isBillable: false, hourlyRate: 120 }))
    );
  });

  it("says that a new rate changes past days, and refuses one that isn't a number", async () => {
    const user = userEvent.setup();
    render(<ProjectDialog open onOpenChange={vi.fn()} mode="edit" project={project} />);
    const rate = screen.getByLabelText("Hourly rate");
    expect(screen.queryByText(/past days/i)).not.toBeInTheDocument();
    await user.clear(rate);
    await user.type(rate, "135");
    expect(rate).toHaveAccessibleDescription("Was $120.00. Past days show revenue at the new rate too.");

    await user.type(rate, " or so");
    await user.click(screen.getByRole("button", { name: "Save project" }));
    expect(await screen.findByText("Enter a rate like 95 or 95.50")).toBeInTheDocument();
    expect(rate).toHaveFocus();
    expect(updateProject).not.toHaveBeenCalled();
  });

  it("picks a named color, and keeps one from before as Custom", async () => {
    const user = userEvent.setup();
    render(<ProjectDialog open onOpenChange={vi.fn()} mode="edit" project={project} />);
    expect(screen.getByRole("radio", { name: "Custom color" })).toBeChecked();
    expect(screen.getByLabelText("Pick your own color")).toHaveValue("#3b82f6");

    await user.click(screen.getByRole("radio", { name: "Teal" }));
    expect(screen.getByRole("radiogroup", { name: "Color: Teal" })).toBeInTheDocument();
    expect(screen.queryByLabelText("Pick your own color")).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Save project" }));
    await waitFor(() => expect(updateProject).toHaveBeenCalledWith("p1", expect.objectContaining({ color: "#0b7d8a" })));
  });

  it("hides the report context when signed out", () => {
    render(<ProjectDialog open onOpenChange={vi.fn()} mode="add" />);
    expect(screen.queryByLabelText(/full report style/i)).not.toBeInTheDocument();
  });

  it("prefills the saved report context when signed in and saves a change to the account", async () => {
    auth.isAuthenticated = true;
    auth.user = { id: "u1", user_metadata: { report_project_contexts: { p1: "construction" } } };
    const onOpenChange = vi.fn();
    const user = userEvent.setup();
    render(<ProjectDialog open onOpenChange={onOpenChange} mode="edit" project={project} />);

    const select = screen.getByLabelText(/full report style/i);
    expect(select).toHaveValue("construction");
    await user.selectOptions(select, "software");
    await user.click(screen.getByRole("button", { name: "Save project" }));

    await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false));
    expect(saveProjectReportContext).toHaveBeenCalledWith(auth.user, "p1", "software");
  });

  it("saves the report context against a newly added project's id", async () => {
    auth.isAuthenticated = true;
    auth.user = { id: "u1", user_metadata: {} };
    const user = userEvent.setup();
    render(<ProjectDialog open onOpenChange={vi.fn()} mode="add" />);

    await user.type(screen.getByLabelText(/project name/i), "Tower");
    await user.selectOptions(screen.getByLabelText("Client"), "Acme");
    await user.selectOptions(screen.getByLabelText(/full report style/i), "construction");
    await user.click(screen.getByRole("button", { name: "Add project" }));

    await waitFor(() =>
      expect(saveProjectReportContext).toHaveBeenCalledWith(auth.user, "new-project", "construction"),
    );
  });
});
