import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ClientDialog } from "@/components/ClientDialog";
import { toast } from "@/hooks/use-toast";

const addClient = vi.fn();
const updateClient = vi.fn();
const persistClient = vi.fn(async () => true);
const renameClientEverywhere = vi.fn(() => true);
const loadFullArchive = vi.fn(async (): Promise<unknown[] | null> => []);
const forceSyncToDatabase = vi.fn(async () => true);
const projects = [{ id: "p1", client: "Acme" }, { id: "p2", client: "Acme", archived: true }, { id: "p3", client: "Globex" }];
const clients = [
  { id: "cl1", name: "Acme" },
  { id: "cl2", name: "Initech", archived: true },
];

vi.mock("@/hooks/useTimeTracking", () => ({
  useTimeTracking: () => ({
    projects, clients, addClient, updateClient, persistClient, renameClientEverywhere, loadFullArchive, forceSyncToDatabase,
  }),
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
    const dialog = screen.getByRole("dialog", { name: "New client" });
    expect(dialog).toHaveAccessibleDescription(/only a name/i);
    expect(dialog.querySelector("form")).toHaveAttribute("novalidate");
    expect(screen.getByLabelText(/client name/i)).toBeRequired();
  });

  it("shows an error and focuses the name when submitted empty", async () => {
    const user = userEvent.setup();
    render(<ClientDialog open onOpenChange={vi.fn()} mode="add" />);

    await user.click(screen.getByRole("button", { name: "Add client" }));

    expect(await screen.findByText("Give the client a name")).toBeInTheDocument();
    await waitFor(() => expect(screen.getByLabelText(/client name/i)).toHaveFocus());
    expect(addClient).not.toHaveBeenCalled();
  });

  it("rejects an invalid email with a message", async () => {
    const user = userEvent.setup();
    render(<ClientDialog open onOpenChange={vi.fn()} mode="add" />);

    await user.type(screen.getByLabelText(/client name/i), "Globex");
    await user.type(screen.getByLabelText("Email"), "not-an-email");
    await user.click(screen.getByRole("button", { name: "Add client" }));

    expect(await screen.findByText("Enter an email like name@example.com")).toBeInTheDocument();
    expect(addClient).not.toHaveBeenCalled();
  });

  it("adds a client, persists it, and closes", async () => {
    const onOpenChange = vi.fn();
    const user = userEvent.setup();
    render(<ClientDialog open onOpenChange={onOpenChange} mode="add" />);

    await user.type(screen.getByLabelText(/client name/i), "Globex");
    await user.click(screen.getByRole("button", { name: "Add client" }));

    await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false));
    expect(addClient).toHaveBeenCalledWith(expect.objectContaining({ name: "Globex" }));
    expect(persistClient).toHaveBeenCalled();
  });

  it("fills the form when editing and saves changes", async () => {
    const user = userEvent.setup();
    render(<ClientDialog open onOpenChange={vi.fn()} mode="edit" client={client} />);

    expect(screen.getByRole("dialog", { name: "Edit client" })).toBeInTheDocument();
    expect(screen.getByLabelText(/client name/i)).toHaveValue("Acme");
    expect(screen.getByLabelText("Email")).toHaveValue("a@acme.test");
    expect(screen.getByLabelText(/client name/i)).toHaveAccessibleDescription(
      "A new name also updates its 2 projects and their tasks."
    );
    await user.click(screen.getByRole("button", { name: "Save client" }));

    await waitFor(() => expect(updateClient).toHaveBeenCalledWith("cl1", expect.objectContaining({ name: "Acme" })));
  });

  // Projects used to keep the old name, which brought the old client back on the next load.
  it("renames the client on its projects and tasks too, and saves them once", async () => {
    const user = userEvent.setup();
    render(<ClientDialog open onOpenChange={vi.fn()} mode="edit" client={client} />);

    await user.clear(screen.getByLabelText(/client name/i));
    await user.type(screen.getByLabelText(/client name/i), "Acme Works");
    await user.click(screen.getByRole("button", { name: "Save client" }));

    await waitFor(() => expect(forceSyncToDatabase).toHaveBeenCalledOnce());
    expect(renameClientEverywhere.mock.calls).toEqual([["Acme", "Acme Works"]]);
  });

  it("changes nothing when the older days, which need the new name too, can't be loaded", async () => {
    loadFullArchive.mockResolvedValueOnce(null);
    const user = userEvent.setup();
    const onOpenChange = vi.fn();
    render(<ClientDialog open onOpenChange={onOpenChange} mode="edit" client={client} />);
    await user.clear(screen.getByLabelText(/client name/i));
    await user.type(screen.getByLabelText(/client name/i), "Acme Works");
    await user.click(screen.getByRole("button", { name: "Save client" }));

    await waitFor(() => expect(toast).toHaveBeenCalledWith(expect.objectContaining({ title: "Client not saved" })));
    expect(updateClient).not.toHaveBeenCalled();
    expect(renameClientEverywhere).not.toHaveBeenCalled();
    expect(onOpenChange).not.toHaveBeenCalled();
  });

  it("says when the new name didn't reach the client's projects and tasks", async () => {
    forceSyncToDatabase.mockResolvedValueOnce(false);
    const user = userEvent.setup();
    render(<ClientDialog open onOpenChange={vi.fn()} mode="edit" client={client} />);

    await user.type(screen.getByLabelText(/client name/i), " Works");
    await user.click(screen.getByRole("button", { name: "Save client" }));

    await waitFor(() => expect(toast).toHaveBeenCalledOnce());
    expect(toast).toHaveBeenCalledWith(expect.objectContaining({ title: "Not everything was saved" }));
  });

  it("doesn't save again when nothing uses the old name", async () => {
    renameClientEverywhere.mockReturnValueOnce(false);
    const user = userEvent.setup();
    const onOpenChange = vi.fn();
    render(<ClientDialog open onOpenChange={onOpenChange} mode="edit" client={client} />);

    await user.type(screen.getByLabelText(/client name/i), " Works");
    await user.click(screen.getByRole("button", { name: "Save client" }));

    await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false));
    expect(forceSyncToDatabase).not.toHaveBeenCalled();
  });

  it("won't take a name another client already has, archived ones included", async () => {
    const user = userEvent.setup();
    render(<ClientDialog open onOpenChange={vi.fn()} mode="edit" client={client} />);

    const name = screen.getByLabelText(/client name/i);
    await user.clear(name);
    await user.type(name, "initech");
    await user.click(screen.getByRole("button", { name: "Save client" }));

    expect(await screen.findByText("Another client already has this name")).toBeInTheDocument();
    expect(name).toHaveFocus();
    expect(updateClient).not.toHaveBeenCalled();
  });

  it("leaves projects alone when the name stays the same", async () => {
    const user = userEvent.setup();
    const onOpenChange = vi.fn();
    render(<ClientDialog open onOpenChange={onOpenChange} mode="edit" client={client} />);

    await user.click(screen.getByRole("button", { name: "Save client" }));

    await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false));
    expect(renameClientEverywhere).not.toHaveBeenCalled();
    expect(forceSyncToDatabase).not.toHaveBeenCalled();
  });

  // A refused save used to say "Client saved" and was gone after a reload.
  it("says when an edit can't be saved, puts the client back, and leaves its projects alone", async () => {
    persistClient.mockResolvedValueOnce(false);
    const user = userEvent.setup();
    const onOpenChange = vi.fn();
    render(<ClientDialog open onOpenChange={onOpenChange} mode="edit" client={client} />);

    await user.type(screen.getByLabelText(/client name/i), " Works");
    await user.click(screen.getByRole("button", { name: "Save client" }));

    await waitFor(() =>
      expect(toast).toHaveBeenCalledWith(expect.objectContaining({ title: "Client not saved", variant: "destructive" }))
    );
    expect(updateClient).toHaveBeenLastCalledWith("cl1", { name: "Acme", contactEmail: "a@acme.test" });
    expect(renameClientEverywhere).not.toHaveBeenCalled();
    expect(onOpenChange).not.toHaveBeenCalled();
    expect(screen.getByLabelText(/client name/i)).toHaveValue("Acme Works");
  });

  it("doesn't add a new client twice when the first save fails", async () => {
    persistClient.mockResolvedValueOnce(false);
    const user = userEvent.setup();
    const onOpenChange = vi.fn();
    render(<ClientDialog open onOpenChange={onOpenChange} mode="add" />);

    await user.type(screen.getByLabelText(/client name/i), "Globex");
    await user.click(screen.getByRole("button", { name: "Add client" }));
    await waitFor(() => expect(toast).toHaveBeenCalled());
    await user.click(screen.getByRole("button", { name: "Add client" }));

    await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false));
    expect(addClient).toHaveBeenCalledOnce();
    expect(updateClient).toHaveBeenCalledWith("new", expect.objectContaining({ name: "Globex" }));
  });
});
