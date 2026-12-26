import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { AppSidebar } from "@/components/AppSidebar";
import { SidebarProvider } from "@/components/ui/sidebar";

let isMobile = false;
let isAuthenticated = false;
let tracking: Record<string, unknown> = {};
const onOpenSearch = vi.fn();

vi.mock("@/hooks/use-mobile", () => ({ useIsMobile: () => isMobile }));
vi.mock("@/hooks/useAuth", () => ({
  useAuth: () => ({ isAuthenticated, user: { email: "me@example.com" }, signOut: vi.fn() }),
}));
vi.mock("@/hooks/useTimeTracking", () => ({ useTimeTracking: () => tracking }));
vi.mock("@/components/AuthDialog", () => ({ AuthDialog: () => null }));

const NOW = new Date("2026-12-24T11:42:00");
vi.mock("@/hooks/useCurrentTime", () => ({ useCurrentTime: () => NOW }));
const running = { id: "a", title: "Checkout flow prototype", startTime: new Date("2026-12-24T10:15:00") };

const renderSidebar = (path = "/") =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <SidebarProvider>
        <AppSidebar onOpenSearch={onOpenSearch} />
      </SidebarProvider>
    </MemoryRouter>,
  );

describe("AppSidebar", () => {
  beforeEach(() => {
    isMobile = false;
    isAuthenticated = false;
    onOpenSearch.mockClear();
    tracking = {
      isDayStarted: true,
      tasks: [running],
      currentTask: running,
      isSyncing: false,
      hasUnsavedChanges: false,
      forceSyncToDatabase: vi.fn(),
    };
  });

  it("lists every page in one group and marks only the current one", () => {
    isAuthenticated = true;
    renderSidebar("/tasks");
    const nav = screen.getByRole("navigation", { name: "Primary" });
    expect(within(nav).getAllByRole("link").map((link) => link.textContent)).toEqual([
      "Dashboard",
      "Tasks",
      "Initiatives",
      "Archive",
      "Weekly Report",
    ]);
    expect(within(nav).getAllByRole("link", { current: "page" })).toEqual([
      within(nav).getByRole("link", { name: "Tasks" }),
    ]);
  });

  it("leaves out Weekly Report when signed out", () => {
    renderSidebar();
    expect(screen.queryByRole("link", { name: "Weekly Report" })).not.toBeInTheDocument();
  });

  it("shows the running task on other pages, linking to the Dashboard", () => {
    renderSidebar("/tasks");
    expect(screen.getByRole("link", { name: /running: checkout flow prototype.*1h 27m/i })).toHaveAttribute("href", "/");
  });

  it.each([
    ["on the Dashboard", "/", {}],
    ["when nothing is running", "/tasks", { currentTask: null }],
    ["when the day has not started", "/tasks", { isDayStarted: false }],
  ])("hides the running task %s", (_, path, state) => {
    Object.assign(tracking, state);
    renderSidebar(path);
    expect(screen.queryByRole("link", { name: /running/i })).not.toBeInTheDocument();
  });

  it("opens search, and collapses while keeping every link named", async () => {
    const user = userEvent.setup();
    renderSidebar();
    await user.click(screen.getByRole("button", { name: "Search" }));
    expect(onOpenSearch).toHaveBeenCalledOnce();

    await user.click(screen.getByRole("button", { name: "Collapse navigation" }));
    expect(screen.getByRole("button", { name: "Expand navigation" })).toHaveAttribute("aria-expanded", "false");
    expect(screen.getByRole("link", { name: "Archive" })).toBeInTheDocument();
  });

  it("saves when signed in and pressed", async () => {
    isAuthenticated = true;
    tracking.hasUnsavedChanges = true;
    const user = userEvent.setup();
    renderSidebar();
    await user.click(screen.getByRole("button", { name: "Unsaved changes" }));
    expect(tracking.forceSyncToDatabase).toHaveBeenCalledOnce();
  });

  it("says so and loads again when the data couldn't be loaded", async () => {
    isAuthenticated = true;
    tracking.loadFailed = true;
    tracking.retryLoad = vi.fn();
    const user = userEvent.setup();
    renderSidebar();
    expect(screen.queryByText("All changes saved")).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Couldn't load" }));
    expect(tracking.retryLoad).toHaveBeenCalledOnce();
    expect(tracking.forceSyncToDatabase).not.toHaveBeenCalled();
  });

  it("is not rendered on phones, which use the tab bar", () => {
    isMobile = true;
    renderSidebar();
    expect(screen.queryByRole("navigation")).not.toBeInTheDocument();
  });
});
