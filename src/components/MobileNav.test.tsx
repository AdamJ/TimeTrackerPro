import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { setFocusSession } from "@/hooks/useFocusTimer";
import { MobileNav } from "@/components/MobileNav";
import { SidebarProvider } from "@/components/ui/sidebar";

let isAuthenticated = false;
let currentTask: unknown = null;
const onOpenSearch = vi.fn();

vi.mock("@/hooks/use-mobile", () => ({ useIsMobile: () => true }));
vi.mock("@/hooks/useAuth", () => ({
  useAuth: () => ({ isAuthenticated, user: { email: "me@example.com" }, signOut: vi.fn() }),
}));
vi.mock("@/hooks/useTimeTracking", () => ({
  useTimeTracking: () => ({
    isDayStarted: !!currentTask,
    tasks: currentTask ? [currentTask] : [],
    currentTask,
    isSyncing: false,
    hasUnsavedChanges: false,
    forceSyncToDatabase: vi.fn(),
  }),
}));
vi.mock("@/components/AuthDialog", () => ({
  AuthDialog: ({ isOpen }: { isOpen: boolean }) => (isOpen ? <p>Auth dialog</p> : null),
}));

const renderNav = (path = "/") =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <SidebarProvider>
        <MobileNav onOpenSearch={onOpenSearch} />
      </SidebarProvider>
    </MemoryRouter>,
  );
const openMore = async () => {
  const user = userEvent.setup();
  await user.click(screen.getByRole("button", { name: "More" }));
  return { user, panel: screen.getByRole("dialog", { name: "More" }) };
};

describe("MobileNav", () => {
  beforeEach(() => {
    isAuthenticated = false;
    currentTask = null;
    onOpenSearch.mockClear();
  });

  it("has four pages and More, with the current page marked", () => {
    renderNav("/initiatives");
    const nav = screen.getByRole("navigation", { name: "Primary" });
    expect(within(nav).getAllByRole("link").map((link) => link.textContent)).toEqual([
      "Dashboard",
      "Tasks",
      "Initiatives",
      "Archive",
    ]);
    expect(within(nav).getByRole("link", { current: "page" })).toHaveTextContent("Initiatives");
    expect(within(nav).getByRole("button", { name: "More" })).toHaveAttribute("aria-expanded", "false");
  });

  it("lists the other pages under More, with Weekly Report only when signed in", async () => {
    isAuthenticated = true;
    renderNav("/settings");
    const { panel } = await openMore();
    expect(within(panel).getByRole("link", { name: "Weekly Report" })).toBeInTheDocument();
    expect(within(panel).getByRole("link", { name: "Settings" })).toHaveAttribute("aria-current", "page");
    expect(within(panel).getByRole("button", { name: "All changes saved" })).toBeInTheDocument();
  });

  it("closes More after a link in it is followed", async () => {
    renderNav();
    const { user, panel } = await openMore();
    expect(within(panel).queryByRole("link", { name: "Weekly Report" })).not.toBeInTheDocument();
    await user.click(within(panel).getByRole("link", { name: "Settings" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  });

  it("closes More with Escape and returns focus to its button", async () => {
    renderNav();
    const { user } = await openMore();
    await user.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(screen.getByRole("button", { name: "More" })).toHaveFocus();
  });

  it("closes More before opening search or sign in", async () => {
    renderNav();
    const first = await openMore();
    await first.user.click(within(first.panel).getByRole("button", { name: "Search" }));
    await waitFor(() => expect(onOpenSearch).toHaveBeenCalledOnce());
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    // so that closing search puts focus back on More, not at the top of the page
    expect(screen.getByRole("button", { name: "More" })).toHaveFocus();

    const second = await openMore();
    await second.user.click(within(second.panel).getByRole("button", { name: "Sign In" }));
    expect(await screen.findByText("Auth dialog")).toBeInTheDocument();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  // The sign-out dialog lives inside More, so More must stay mounted under it.
  it("asks before signing out", async () => {
    isAuthenticated = true;
    renderNav();
    const { user, panel } = await openMore();
    await user.click(within(panel).getByRole("button", { name: "me@example.com" }));
    await user.click(await screen.findByRole("menuitem", { name: /sign out/i }));
    const dialog = await screen.findByRole("alertdialog");
    const layer = (element: HTMLElement) => Number(/z-\[(\d+)\]/.exec(element.className)?.[1]);
    // The panel used to cover the dialog's buttons.
    expect(layer(dialog)).toBeGreaterThan(layer(panel));
  });

  it("shows the focus timer on the running task", () => {
    currentTask = { id: "a", title: "Checkout flow", startTime: new Date() };
    const startedAt = Date.now();
    localStorage.setItem("timetracker_focus_settings", JSON.stringify({ isOn: true }));
    setFocusSession({ phase: "focus", round: 1, startedAt, endsAt: startedAt + 25 * 60_000 });
    renderNav("/tasks");
    expect(screen.getByRole("link", { name: /Focus, 25 min left/ })).toHaveTextContent("Focus 25 min");
    localStorage.clear();
  });

  it("shows the running task above the tabs, except on the Dashboard", () => {
    currentTask = { id: "a", title: "Checkout flow", startTime: new Date() };
    const { unmount } = renderNav("/tasks");
    expect(screen.getByRole("link", { name: /running: checkout flow/i })).toHaveAttribute("href", "/");
    unmount();
    renderNav("/");
    expect(screen.queryByRole("link", { name: /running/i })).not.toBeInTheDocument();
  });
});
