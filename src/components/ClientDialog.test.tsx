import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ClientDialog } from "@/components/ClientDialog";
import { toast } from "@/hooks/use-toast";

const addClient = vi.fn();
const updateClient = vi.fn();
const persistClient = vi.fn(async () => true);
const updateProject = vi.fn();
const forceSyncToDatabase = vi.fn(async () => true);
const projects = [
  { id: "p1", name: "Site", client: "Acme", color: "#000" },
  { id: "p2", name: "Shop", client: "Acme", color: "#000", archived: true },
  { id: "p3", name: "Other", client: "Globex", color: "#000" },
];

vi.mock("@/hooks/useTimeTracking", () => ({
  useTimeTracking: () => ({ projects, addClient, updateClient, persistClient, updateProject, forceSyncToDatabase }),
}));
vi.mock("@/hooks/use-toast", () => ({ toast: vi.fn() }));

const client = { id: "cl1", name: "Acme", archived: false, createdAt: "2026-01-01T00:00:00.000Z", contactEmail: "a@acme.test" };

describe("ClientDialog", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    addClient.mockImplementation((d) => ({ id: "new", archived: false, createdAt: "now", ...d }));
    updateClient.mockImplementation((id, d) => ({ ...client, ...d }));
  });

  it("is a named, described modal dialog with a real form", () => {
    render(<ClientDialog open onOpenChange={vi.fn()} mode="add" />);
    const dialog = screen.getByRole("dialog", { name: "Add Client" });
    expect(dialog).toHaveAccessibleDescription(/bill your projects/i);
    expect(dialog.querySelector("form")).toHaveAttribute("novalidate");
    expect(screen.getByLabelText(/client name/i)).toBeRequired();
  });

  it("shows an error and focuses the name when submitted empty", async () => {
    const user = userEvent.setup();
    render(<ClientDialog open onOpenChange={vi.fn()} mode="add" />);

    await user.click(screen.getByRole("button", { name: "Add Client" }));

    expect(await screen.findByText("Client name is required")).toBeInTheDocument();
    await waitFor(() => expect(screen.getByLabelText(/client name/i)).toHaveFocus());
    expect(addClient).not.toHaveBeenCalled();
  });

  it("rejects an invalid email with a message", async () => {
    const user = userEvent.setup();
    render(<ClientDialog open onOpenChange={vi.fn()} mode="add" />);

    await user.type(screen.getByLabelText(/client name/i), "Globex");
    await user.type(screen.getByLabelText("Email"), "not-an-email");
    await user.click(screen.getByRole("button", { name: "Add Client" }));

    expect(await screen.findByText("Enter a valid email address")).toBeInTheDocument();
    expect(addClient).not.toHaveBeenCalled();
  });

  it("adds a client, persists it, and closes", async () => {
    const onOpenChange = vi.fn();
    const user = userEvent.setup();
    render(<ClientDialog open onOpenChange={onOpenChange} mode="add" />);

    await user.type(screen.getByLabelText(/client name/i), "Globex");
    await user.click(screen.getByRole("button", { name: "Add Client" }));

    await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false));
    expect(addClient).toHaveBeenCalledWith(expect.objectContaining({ name: "Globex" }));
    expect(persistClient).toHaveBeenCalled();
  });

  it("fills the form when editing and saves changes", async () => {
    const user = userEvent.setup();
    render(<ClientDialog open onOpenChange={vi.fn()} mode="edit" client={client} />);

    expect(screen.getByRole("dialog", { name: "Edit Client" })).toBeInTheDocument();
    expect(screen.getByLabelText(/client name/i)).toHaveValue("Acme");
    expect(screen.getByLabelText("Email")).toHaveValue("a@acme.test");
    await user.click(screen.getByRole("button", { name: "Save Changes" }));

    await waitFor(() => expect(updateClient).toHaveBeenCalledWith("cl1", expect.objectContaining({ name: "Acme" })));
  });

  // Projects used to keep the old name, which brought the old client back on the next load.
  it("renames the client on its projects too, and saves them once", async () => {
    const user = userEvent.setup();
    render(<ClientDialog open onOpenChange={vi.fn()} mode="edit" client={client} />);

    await user.clear(screen.getByLabelText(/client name/i));
    await user.type(screen.getByLabelText(/client name/i), "Acme Works");
    await user.click(screen.getByRole("button", { name: "Save Changes" }));

    await waitFor(() => expect(forceSyncToDatabase).toHaveBeenCalledOnce());
    expect(updateProject.mock.calls).toEqual([
      ["p1", { client: "Acme Works" }],
      ["p2", { client: "Acme Works" }],
    ]);
  });

  it("leaves projects alone when the name stays the same", async () => {
    const user = userEvent.setup();
    const onOpenChange = vi.fn();
    render(<ClientDialog open onOpenChange={onOpenChange} mode="edit" client={client} />);

    await user.click(screen.getByRole("button", { name: "Save Changes" }));

    await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false));
    expect(updateProject).not.toHaveBeenCalled();
    expect(forceSyncToDatabase).not.toHaveBeenCalled();
  });

  // A refused save used to say "Client saved" and was gone after a reload.
  it("says when an edit can't be saved, puts the client back, and leaves its projects alone", async () => {
    persistClient.mockResolvedValueOnce(false);
    const user = userEvent.setup();
    const onOpenChange = vi.fn();
    render(<ClientDialog open onOpenChange={onOpenChange} mode="edit" client={client} />);

    await user.type(screen.getByLabelText(/client name/i), " Works");
    await user.click(screen.getByRole("button", { name: "Save Changes" }));

    await waitFor(() =>
      expect(toast).toHaveBeenCalledWith(expect.objectContaining({ title: "Client not saved", variant: "destructive" }))
    );
    expect(updateClient).toHaveBeenLastCalledWith("cl1", { name: "Acme", contactEmail: "a@acme.test" });
    expect(updateProject).not.toHaveBeenCalled();
    expect(onOpenChange).not.toHaveBeenCalled();
    expect(screen.getByLabelText(/client name/i)).toHaveValue("Acme Works");
  });

  it("doesn't add a new client twice when the first save fails", async () => {
    persistClient.mockResolvedValueOnce(false);
    const user = userEvent.setup();
    const onOpenChange = vi.fn();
    render(<ClientDialog open onOpenChange={onOpenChange} mode="add" />);

    await user.type(screen.getByLabelText(/client name/i), "Globex");
    await user.click(screen.getByRole("button", { name: "Add Client" }));
    await waitFor(() => expect(toast).toHaveBeenCalled());
    await user.click(screen.getByRole("button", { name: "Add Client" }));

    await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false));
    expect(addClient).toHaveBeenCalledOnce();
    expect(updateClient).toHaveBeenCalledWith("new", expect.objectContaining({ name: "Globex" }));
  });
});
