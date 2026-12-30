import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, useLocation } from "react-router-dom";
import type { Client, DayRecord, Project } from "@/contexts/TimeTrackingContext";
import Settings from "@/pages/Settings";

const mockToast = vi.fn();
const mockUseAuth = vi.fn();
const saveReportAuthor = vi.fn();
const downloadFile = vi.fn(async (_content: unknown, name: unknown, _type: unknown): Promise<unknown> => name);
const eraseThisDevice = vi.fn();
let isMobile = true;

vi.mock("@/hooks/use-toast", () => ({ toast: (...args: unknown[]) => mockToast(...args) }));
vi.mock("@/hooks/use-mobile", () => ({ useIsMobile: () => isMobile }));
vi.mock("@/hooks/useAuth", () => ({ useAuth: () => mockUseAuth() }));
vi.mock("@/hooks/usePageTitle", () => ({
  usePageTitle: () => ({ setTitle: vi.fn(), setBadge: vi.fn(), setDescription: vi.fn(), setActions: vi.fn() }),
}));
vi.mock("@/lib/reportProfile", async (original) => ({
  ...(await original<typeof import("@/lib/reportProfile")>()),
  saveReportAuthor: (...args: unknown[]) => saveReportAuthor(...args),
}));
vi.mock("@/lib/textOutput", () => ({
  downloadFile: (content: string, name: string, type: string) => downloadFile(content, name, type),
}));
vi.mock("@/services/localStorageService/clearLocalData", async (original) => ({
  ...(await original<typeof import("@/services/localStorageService/clearLocalData")>()),
  eraseThisDevice: () => eraseThisDevice(),
}));

const project = (id: string, name: string, client: string, more: Partial<Project> = {}): Project => ({
  id,
  name,
  client,
  color: "#505f46",
  ...more,
});
const client = (name: string, more: Partial<Client> = {}): Client => ({
  id: name,
  name,
  archived: false,
  createdAt: "2026-01-01T00:00:00.000Z",
  ...more,
});

const context = {
  loading: false,
  isSyncing: false,
  hasUnsavedChanges: false,
  archivedDays: [] as DayRecord[],
  projects: [] as Project[],
  clients: [] as Client[],
  categories: [] as { id: string; name: string; color: string; isBillable?: boolean }[],
  initiatives: [] as { id: string; projectId: string }[],
  archiveProject: vi.fn(),
  restoreProject: vi.fn(),
  deleteProject: vi.fn(),
  archiveClient: vi.fn(),
  restoreClient: vi.fn(),
  persistClients: vi.fn(async () => true),
  deleteCategory: vi.fn(),
  resetProjectsToDefaults: vi.fn(),
  forceSyncToDatabase: vi.fn(async () => true),
  exportToCSV: vi.fn(() => "csv"),
  exportToJSON: vi.fn(() => "{}"),
  importFromCSV: vi.fn(),
  generateInvoiceData: vi.fn(() => ({ tasks: [{ id: "t1" }] })),
};
vi.mock("@/hooks/useTimeTracking", () => ({ useTimeTracking: () => context }));

const Where = () => <output data-testid="where">{useLocation().search}</output>;
const renderSettings = (path = "/settings") =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <Settings />
      <Where />
    </MemoryRouter>
  );
const openMenu = async (user: ReturnType<typeof userEvent.setup>, name: string) => {
  await user.click(screen.getByRole("button", { name: `More for ${name}` }));
  return screen.findByRole("menu");
};

const signedOut = { isAuthenticated: false, loading: false, user: null };
const signedIn = {
  isAuthenticated: true,
  loading: false,
  user: { id: "u1", email: "sam@example.com", user_metadata: { report_author_name: "Sam", report_author_title: "" } },
};

beforeEach(() => {
  localStorage.clear();
  vi.clearAllMocks();
  isMobile = true;
  mockUseAuth.mockReturnValue(signedOut);
  saveReportAuthor.mockResolvedValue({ error: null });
  eraseThisDevice.mockResolvedValue({ ok: true });
  Object.assign(context, {
    archivedDays: [],
    projects: [
      project("p1", "Storefront", "Harbor", { hourlyRate: 95 }),
      project("p2", "Admin", "Studio", { isBillable: false }),
      project("p3", "Old site", "Harbor", { archived: true }),
    ],
    clients: [client("Harbor"), client("Studio"), client("Quiet"), client("Gone", { archived: true })],
    categories: [
      { id: "c1", name: "Design", color: "#000" },
      { id: "c2", name: "Break", color: "#000", isBillable: false },
    ],
    initiatives: [{ id: "i1", projectId: "p1" }],
    hasUnsavedChanges: false,
  });
});
afterEach(() => vi.unstubAllGlobals());

describe("Settings tabs", () => {
  it("opens the tab named in the address, and falls back to projects", () => {
    const { unmount } = renderSettings("/settings?tab=categories");
    expect(screen.getByRole("tab", { name: "Categories" })).toHaveAttribute("aria-selected", "true");
    unmount();
    renderSettings("/settings?tab=nonsense");
    expect(screen.getByRole("tab", { name: "Projects" })).toHaveAttribute("aria-selected", "true");
  });

  it("puts the chosen tab in the address", async () => {
    renderSettings();
    await userEvent.setup().click(screen.getByRole("tab", { name: "Your data" }));
    expect(screen.getByTestId("where")).toHaveTextContent("?tab=data");
  });

  it("adds what the tab lists from the button beside the tabs", async () => {
    isMobile = false;
    const user = userEvent.setup();
    renderSettings();
    await user.click(screen.getByRole("button", { name: "Add project" }));
    expect(await screen.findByRole("dialog", { name: /project/i })).toBeInTheDocument();
    await user.keyboard("{Escape}");
    await user.click(screen.getByRole("tab", { name: "Categories" }));
    expect(screen.getByRole("button", { name: "Add category" })).toBeInTheDocument();
    await user.click(screen.getByRole("tab", { name: "Preferences" }));
    expect(screen.queryByRole("button", { name: /^Add/ })).not.toBeInTheDocument();
  });
});

describe("Projects", () => {
  it("lists projects under their client, with rate or not billable", () => {
    renderSettings();
    const harbor = screen.getByRole("region", { name: "Harbor" });
    expect(within(harbor).getByRole("button", { name: /^Edit\s*Storefront$/ })).toBeInTheDocument();
    expect(within(harbor).getByText("$95/hr")).toBeInTheDocument();
    expect(within(harbor).queryByText("Old site")).not.toBeInTheDocument();
    expect(within(screen.getByRole("region", { name: "Studio" })).getByText("Not billable")).toBeInTheDocument();
    expect(within(screen.getByRole("region", { name: "Quiet" })).getByText("No projects")).toBeInTheDocument();
    expect(within(harbor).getByRole("link", { name: /^1 initiative\s*for Storefront$/ })).toHaveAttribute(
      "href",
      "/initiatives?project=p1"
    );
  });

  it("says why a client can't be archived yet, and doesn't try", async () => {
    const user = userEvent.setup();
    renderSettings();
    const menu = await openMenu(user, "Harbor");
    const item = within(menu).getByRole("menuitem", { name: /Archive client.*Archive its project first/ });
    expect(item).toHaveAttribute("aria-disabled", "true");
    fireEvent.click(item);
    expect(context.archiveClient).not.toHaveBeenCalled();
  });

  it("archives a client without projects, and keeps the focus on the page", async () => {
    context.archiveClient.mockReturnValue(null);
    const user = userEvent.setup();
    renderSettings();
    await user.click(within(await openMenu(user, "Quiet")).getByRole("menuitem", { name: "Archive client" }));
    expect(context.archiveClient).toHaveBeenCalledWith("Quiet");
    expect(context.persistClients).toHaveBeenCalledOnce();
    await waitFor(() => expect(screen.getByRole("button", { name: "Add client" })).toHaveFocus());
  });

  it("puts a client back when archiving it can't be saved", async () => {
    context.archiveClient.mockReturnValue(null);
    context.persistClients.mockResolvedValueOnce(false);
    const user = userEvent.setup();
    renderSettings();
    await user.click(within(await openMenu(user, "Quiet")).getByRole("menuitem", { name: "Archive client" }));
    await waitFor(() => expect(mockToast).toHaveBeenCalledWith(expect.objectContaining({ title: "Client not archived" })));
    expect(context.restoreClient).toHaveBeenCalledWith("Quiet");
  });

  it("starts a project under the client whose menu was used", async () => {
    const user = userEvent.setup();
    renderSettings();
    await user.click(within(await openMenu(user, "Studio")).getByRole("menuitem", { name: "Add project" }));
    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByLabelText(/client/i)).toHaveValue("Studio");
  });

  it("restores archived projects and clients", async () => {
    const user = userEvent.setup();
    renderSettings();
    await user.click(screen.getByRole("button", { name: "Archived: 1 client, 1 project" }));
    await user.click(screen.getByRole("button", { name: /^Restore\s*Old site$/ }));
    expect(context.restoreProject).toHaveBeenCalledWith("p3");
    await user.click(screen.getByRole("button", { name: /^Restore\s*Gone$/ }));
    expect(context.restoreClient).toHaveBeenCalledWith("Gone");
  });

  it("asks before deleting a project, and says its initiatives go too", async () => {
    const user = userEvent.setup();
    renderSettings();
    await user.click(within(await openMenu(user, "Storefront")).getByRole("menuitem", { name: "Delete project" }));
    const dialog = await screen.findByRole("alertdialog", { name: "Delete Storefront?" });
    expect(dialog).toHaveAccessibleDescription(/Its initiative is deleted too/);
    await user.click(within(dialog).getByRole("button", { name: "Cancel" }));
    expect(context.deleteProject).not.toHaveBeenCalled();
    await waitFor(() => expect(screen.getByRole("button", { name: "More for Storefront" })).toHaveFocus());

    await user.click(within(await openMenu(user, "Storefront")).getByRole("menuitem", { name: "Delete project" }));
    await user.click(await screen.findByRole("button", { name: "Delete project" }));
    expect(context.deleteProject).toHaveBeenCalledWith("p1");
  });
});

describe("Categories", () => {
  it("says which aren't billable, and warns when deleting one", async () => {
    isMobile = false;
    const user = userEvent.setup();
    renderSettings("/settings?tab=categories");
    expect(screen.getAllByText("Not billable")).toHaveLength(1);
    await user.click(screen.getByRole("button", { name: "Delete Break" }));
    const dialog = await screen.findByRole("alertdialog", { name: "Delete Break?" });
    expect(dialog).toHaveAccessibleDescription(/can then count as billable/);
    await user.click(within(dialog).getByRole("button", { name: "Delete category" }));
    expect(context.deleteCategory).toHaveBeenCalledWith("c2");
  });
});

describe("Timer reminder", () => {
  const KEY = "timetracker_background_notifications_enabled";
  const getSwitch = () => screen.getByRole("switch", { name: "Timer reminder" });

  it("asks for permission and turns on once granted", async () => {
    const requestPermission = vi.fn().mockResolvedValue("granted");
    vi.stubGlobal("Notification", { permission: "default", requestPermission });
    renderSettings("/settings?tab=preferences");
    fireEvent.click(getSwitch());
    await waitFor(() => expect(getSwitch()).toHaveAttribute("data-state", "checked"));
    expect(requestPermission).toHaveBeenCalledOnce();
    expect(localStorage.getItem(KEY)).toBe("true");
  });

  it("stays off and says why when permission is denied", async () => {
    vi.stubGlobal("Notification", { permission: "default", requestPermission: vi.fn().mockResolvedValue("denied") });
    renderSettings("/settings?tab=preferences");
    fireEvent.click(getSwitch());
    await waitFor(() =>
      expect(mockToast).toHaveBeenCalledWith(
        expect.objectContaining({ title: "Notifications blocked", variant: "destructive" })
      )
    );
    expect(getSwitch()).toHaveAttribute("data-state", "unchecked");
  });

  it("turns off without asking for permission", async () => {
    localStorage.setItem(KEY, "true");
    const requestPermission = vi.fn();
    vi.stubGlobal("Notification", { permission: "granted", requestPermission });
    renderSettings("/settings?tab=preferences");
    fireEvent.click(getSwitch());
    await waitFor(() => expect(getSwitch()).toHaveAttribute("data-state", "unchecked"));
    expect(requestPermission).not.toHaveBeenCalled();
    expect(localStorage.getItem(KEY)).toBe("false");
  });

  it("is off limits where the browser has no notifications", () => {
    const original = (window as { Notification?: unknown }).Notification;
    delete (window as { Notification?: unknown }).Notification;
    renderSettings("/settings?tab=preferences");
    expect(getSwitch()).toBeDisabled();
    (window as { Notification?: unknown }).Notification = original;
  });
});

describe("Focus timer", () => {
  const getSwitch = () => screen.getByRole("switch", { name: "Focus timer" });
  const saved = () => JSON.parse(localStorage.getItem("timetracker_focus_settings") ?? "null");

  it("is off, and shows its lengths and asks for notifications once turned on", async () => {
    const requestPermission = vi.fn().mockResolvedValue("granted");
    vi.stubGlobal("Notification", { permission: "default", requestPermission });
    renderSettings("/settings?tab=preferences");
    expect(getSwitch()).toHaveAttribute("data-state", "unchecked");
    expect(screen.queryByLabelText("Long break")).not.toBeInTheDocument();

    fireEvent.click(getSwitch());
    await waitFor(() => expect(requestPermission).toHaveBeenCalledOnce());
    expect(screen.getByLabelText("Focus")).toHaveTextContent("25 min");
    expect(screen.getByLabelText("Break")).toHaveTextContent("5 min");
    expect(screen.getByLabelText("Long break")).toHaveTextContent("15 min");
    expect(saved().isOn).toBe(true);
  });

  it("works with notifications blocked, and says where notices show", async () => {
    vi.stubGlobal("Notification", { permission: "denied", requestPermission: vi.fn() });
    renderSettings("/settings?tab=preferences");
    fireEvent.click(getSwitch());
    expect(await screen.findByText(/Notifications are blocked, so notices only show in the app/)).toBeInTheDocument();
    expect(getSwitch()).toHaveAttribute("data-state", "checked");
  });

  it("ends a running session when turned off, and keeps the lengths", () => {
    localStorage.setItem(
      "timetracker_focus_settings",
      JSON.stringify({ isOn: true, lengths: { focus: 50, break: 10, longBreak: 20 } }),
    );
    localStorage.setItem("timetracker_focus_session", JSON.stringify({ phase: "focus", round: 1, startedAt: 0, endsAt: 1 }));
    renderSettings("/settings?tab=preferences");
    fireEvent.click(getSwitch());
    expect(localStorage.getItem("timetracker_focus_session")).toBeNull();
    expect(saved()).toEqual({ isOn: false, lengths: { focus: 50, break: 10, longBreak: 20 } });
  });
});

describe("Report author", () => {
  it("is only there when signed in", () => {
    renderSettings("/settings?tab=preferences");
    expect(screen.queryByLabelText("Job title")).not.toBeInTheDocument();
  });

  it("saves once, on leaving both fields, and only when something changed", async () => {
    mockUseAuth.mockReturnValue(signedIn);
    const user = userEvent.setup();
    renderSettings("/settings?tab=preferences");
    await user.click(screen.getByLabelText("Name"));
    await user.click(document.body);
    expect(saveReportAuthor).not.toHaveBeenCalled();

    await user.type(screen.getByLabelText("Name"), " R");
    await user.tab();
    await user.type(screen.getByLabelText("Job title"), "Designer");
    expect(saveReportAuthor).not.toHaveBeenCalled();
    await user.click(document.body);
    expect(await screen.findByText("Saved")).toBeInTheDocument();
    expect(saveReportAuthor.mock.calls).toEqual([["Sam R", "Designer"]]);
  });

  it("keeps what was typed and offers another try when saving fails", async () => {
    mockUseAuth.mockReturnValue(signedIn);
    saveReportAuthor.mockResolvedValueOnce({ error: new Error("offline") });
    const user = userEvent.setup();
    renderSettings("/settings?tab=preferences");
    await user.type(screen.getByLabelText("Job title"), "Designer{Enter}");
    await user.click(await screen.findByRole("button", { name: "Try again" }));
    expect(saveReportAuthor).toHaveBeenCalledTimes(2);
    expect(await screen.findByText("Saved")).toBeInTheDocument();
    expect(screen.getByLabelText("Job title")).toHaveValue("Designer");
  });
});

describe("Your data", () => {
  it("keeps backups and Delete everything to people without an account", () => {
    const { unmount } = renderSettings("/settings?tab=data");
    expect(screen.getByRole("heading", { name: "Restore a backup" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Delete everything" })).toBeInTheDocument();
    unmount();

    mockUseAuth.mockReturnValue(signedIn);
    renderSettings("/settings?tab=data");
    expect(screen.getByText("sam@example.com")).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Restore a backup" })).not.toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Delete everything" })).not.toBeInTheDocument();
  });

  it("deletes everything only after the word is typed", async () => {
    const user = userEvent.setup();
    renderSettings("/settings?tab=data");
    await user.click(screen.getByRole("button", { name: "Delete…" }));
    await user.click(await screen.findByRole("button", { name: "Delete everything" }));
    expect(screen.getByRole("alert")).toHaveTextContent("Type the word “delete” first.");
    expect(screen.getByLabelText(/Type “delete”/)).toHaveFocus();
    expect(eraseThisDevice).not.toHaveBeenCalled();

    await user.type(screen.getByLabelText(/Type “delete”/), "Delete{Enter}");
    expect(eraseThisDevice).toHaveBeenCalledOnce();
  });

  it("offers to save only when something is unsaved", async () => {
    mockUseAuth.mockReturnValue(signedIn);
    context.hasUnsavedChanges = true;
    renderSettings("/settings?tab=data");
    await userEvent.setup().click(screen.getByRole("button", { name: "Save now" }));
    expect(context.forceSyncToDatabase).toHaveBeenCalledOnce();
  });

  const track = (startTime: Date) => {
    context.archivedDays = [{ id: "d1", startTime, tasks: [{ client: "Harbor" }] }] as unknown as DayRecord[];
  };

  it("downloads picked dates, the last day included", async () => {
    track(new Date(2026, 0, 9, 17));
    const user = userEvent.setup();
    renderSettings("/settings?tab=data");
    await user.selectOptions(screen.getByLabelText("Dates"), "custom");
    fireEvent.change(screen.getByLabelText("First day"), { target: { value: "2026-01-05" } });
    fireEvent.change(screen.getByLabelText("Last day"), { target: { value: "2026-01-09" } });
    await user.click(screen.getByRole("button", { name: "Download" }));
    expect(context.exportToCSV).toHaveBeenCalledWith(new Date(2026, 0, 5), new Date(2026, 0, 9, 23, 59, 59, 999));
    expect(downloadFile).toHaveBeenCalledWith("csv", "timetracker_export_2026-01-05_to_2026-01-09.csv", expect.any(String));
    expect(await screen.findByText("Downloaded timetracker_export_2026-01-05_to_2026-01-09.csv")).toBeInTheDocument();
  });

  describe("with only the latest days loaded", () => {
    const older = { id: "d0", startTime: new Date(2025, 5, 2, 9), tasks: [{ client: "Harbor" }] };
    const loadFullArchive = vi.fn();
    beforeEach(() => {
      track(new Date(2026, 0, 9, 17));
      loadFullArchive.mockReset().mockImplementation(async () => [...context.archivedDays, older]);
      Object.assign(context, { archiveSince: new Date(2026, 0, 1), loadFullArchive });
    });
    afterEach(() => Object.assign(context, { archiveSince: null, loadFullArchive: undefined }));

    it("gets the older days for a file of all dates", async () => {
      renderSettings("/settings?tab=data");
      await userEvent.setup().click(screen.getByRole("button", { name: "Download" }));
      expect(loadFullArchive).toHaveBeenCalledOnce();
      expect(downloadFile).toHaveBeenCalledOnce();
    });

    it("doesn't get them for dates that are already here", async () => {
      const user = userEvent.setup();
      renderSettings("/settings?tab=data");
      await user.selectOptions(screen.getByLabelText("Dates"), "custom");
      fireEvent.change(screen.getByLabelText("First day"), { target: { value: "2026-01-05" } });
      fireEvent.change(screen.getByLabelText("Last day"), { target: { value: "2026-01-09" } });
      await user.click(screen.getByRole("button", { name: "Download" }));
      expect(downloadFile).toHaveBeenCalledOnce();
      expect(loadFullArchive).not.toHaveBeenCalled();
    });

    it("downloads nothing when they can't be loaded", async () => {
      loadFullArchive.mockResolvedValue(null);
      renderSettings("/settings?tab=data");
      await userEvent.setup().click(screen.getByRole("button", { name: "Download" }));
      expect(await screen.findByText(/Couldn't get your older days/)).toBeInTheDocument();
      expect(downloadFile).not.toHaveBeenCalled();
    });
  });

  it("says so instead of downloading an empty file", async () => {
    renderSettings("/settings?tab=data");
    await userEvent.setup().click(screen.getByRole("button", { name: "Download" }));
    expect(downloadFile).not.toHaveBeenCalled();
    expect(document.getElementById("download-message")).not.toBeEmptyDOMElement();
  });

  it.each([
    ["shows the name chosen in the desktop save dialog", async () => "mine.csv", "Downloaded mine.csv"],
    ["shows nothing when the save dialog is closed", async () => null, ""],
    ["says when the file couldn't be saved", async () => Promise.reject(new Error("full")), "Couldn't save the file. Please try again."],
  ])("%s", async (_name, result, message) => {
    track(new Date(2026, 0, 9, 17));
    downloadFile.mockImplementationOnce(result);
    renderSettings("/settings?tab=data");
    await userEvent.setup().click(screen.getByRole("button", { name: "Download" }));
    expect(downloadFile).toHaveBeenCalled();
    expect(document.getElementById("download-message")?.textContent).toBe(message);
  });

  it("asks for a client before making an invoice", async () => {
    track(new Date(2026, 0, 9, 17));
    const user = userEvent.setup();
    renderSettings("/settings?tab=data");
    await user.click(screen.getByRole("button", { name: "Invoice" }));
    await user.click(screen.getByRole("button", { name: "Download" }));
    expect(screen.getByText("Choose a client for the invoice.")).toBeInTheDocument();
    expect(screen.getByLabelText("Client")).toHaveFocus();
    await user.selectOptions(screen.getByLabelText("Client"), "Harbor");
    await user.click(screen.getByRole("button", { name: "Download" }));
    expect(downloadFile).toHaveBeenCalledWith(expect.stringContaining("t1"), "invoice_Harbor.json", expect.any(String));
  });

  it("shows what came of adding a file", async () => {
    context.importFromCSV.mockResolvedValue({ success: true, message: "Imported 3 tasks" });
    renderSettings("/settings?tab=data");
    const file = new File(["x"], "time.csv", { type: "text/csv" });
    file.text = async () => "x";
    fireEvent.change(screen.getByLabelText("CSV file"), { target: { files: [file] } });
    expect(await screen.findByText("Imported 3 tasks")).toBeInTheDocument();
  });

  it("asks before resetting projects", async () => {
    const user = userEvent.setup();
    renderSettings("/settings?tab=data");
    await user.click(screen.getByRole("button", { name: "Reset…" }));
    expect(context.resetProjectsToDefaults).not.toHaveBeenCalled();
    await user.click(await screen.findByRole("button", { name: "Reset projects" }));
    expect(context.resetProjectsToDefaults).toHaveBeenCalledOnce();
  });
});
